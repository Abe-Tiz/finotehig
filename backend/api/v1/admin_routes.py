"""Admin routes — payment toggle (SRS FR-83 → FR-89)."""

from datetime import datetime, timedelta, timezone
import csv
import io
import json
import re
from flask import Blueprint, Response, current_app, g, request, stream_with_context
from bson import ObjectId

from core.exceptions import AuthenticationError, NotFoundError, ValidationError
from core.permissions import require_permission
from core.response import success
from services import feature_flag_service
from core.collections import Collections
from core.database import get_collection
from models.audit_log import list_audit_logs
from services.admin_analytics_service import get_dashboard_analytics
from core.pagination import paginate_response, parse_pagination_args
from core.permissions import require_role
from integrations.email import get_email_provider
from models.base import utcnow
from services.system_reports_service import REPORT_TITLES, build_report
from core.audit import write_audit


bp = Blueprint("admin", __name__)


def require_report_access(fn):
    """Let platform admins in directly; managers need the explicit grant."""
    from functools import wraps
    from core.exceptions import PermissionDeniedError

    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = g.current_user
        if not user:
            raise AuthenticationError("Authentication required.")
        roles = set(user.get("roles") or [])
        permissions = set(user.get("permissions") or [])
        if "admin" not in roles and "report.read" not in permissions:
            raise PermissionDeniedError("System reports require the admin role or report.read permission.")
        return fn(*args, **kwargs)
    return wrapper


def _system_report_params():
    report_type = (request.args.get("type") or "overview").strip().lower()
    if report_type not in REPORT_TITLES:
        raise ValidationError("Unknown report type.")

    today = datetime.now(timezone.utc).date()
    default_from = today - timedelta(days=29)
    try:
        start_day = datetime.strptime(request.args.get("date_from", default_from.isoformat()), "%Y-%m-%d").date()
        end_day = datetime.strptime(request.args.get("date_to", today.isoformat()), "%Y-%m-%d").date()
    except ValueError:
        raise ValidationError("Report dates must use YYYY-MM-DD format.")
    if end_day < start_day:
        raise ValidationError("Report end date must be on or after the start date.")
    if end_day > today:
        raise ValidationError("Report end date cannot be in the future.")
    if (end_day - start_day).days > 365:
        raise ValidationError("Report date range cannot exceed 366 days.")
    start = datetime.combine(start_day, datetime.min.time(), tzinfo=timezone.utc)
    end = datetime.combine(end_day + timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
    return report_type, start, end, start_day, end_day


@bp.get("/reports")
@require_report_access
def system_report():
    report_type, start, end, _, _ = _system_report_params()
    report = build_report(report_type, start, end)
    write_audit(module="report", action="generated", entity_type="system_report", actor_id=g.current_user.get("id"), extra={"report_type": report_type, "date_from": start.date().isoformat(), "date_to": (end - timedelta(days=1)).date().isoformat()})
    return success(report)


@bp.get("/reports/export")
@require_report_access
def export_system_report():
    report_type, start, end, start_day, end_day = _system_report_params()
    report = build_report(report_type, start, end)
    write_audit(module="report", action="exported", entity_type="system_report", actor_id=g.current_user.get("id"), extra={"report_type": report_type, "date_from": start_day.isoformat(), "date_to": end_day.isoformat(), "format": "csv"})
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(report["columns"])
    for row in report["rows"]:
        writer.writerow([_audit_csv_value(row.get(column)) for column in report["columns"]])
    filename = f"{report_type}-report-{start_day:%Y%m%d}-{end_day:%Y%m%d}.csv"
    return Response(
        "\ufeff" + output.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _audit_query():
    query = {}
    for field in ("module", "action"):
        value = request.args.get(field, "").strip()
        if value:
            query[field] = value

    actor = request.args.get("actor", "").strip()
    if actor:
        query["actor_id"] = {"$in": [ObjectId(actor), actor]} if ObjectId.is_valid(actor) else actor

    search = request.args.get("q", "").strip()
    if search:
        safe_pattern = re.escape(search[:100])
        query["$or"] = [
            {field: {"$regex": safe_pattern, "$options": "i"}}
            for field in ("module", "action", "entity_type", "request_path", "entity_id")
        ]

    created = {}
    for param, op in (("date_from", "$gte"), ("date_to", "$lt")):
        raw = request.args.get(param, "").strip()
        if not raw:
            continue
        try:
            parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            if param == "date_to" and len(raw) == 10:
                parsed += timedelta(days=1)
            created[op] = parsed
        except ValueError:
            raise ValidationError(f"{param} must be an ISO date or datetime.")
    if created:
        query["created_at"] = created
    return query


def _audit_csv_value(value):
    if value is None:
        return ""
    if isinstance(value, (datetime,)):
        value = value.isoformat()
    elif isinstance(value, (dict, list, tuple)):
        from core.audit import _redact
        value = json.dumps(_redact(value), ensure_ascii=False, default=str, sort_keys=True)
    elif isinstance(value, ObjectId):
        value = str(value)
    if isinstance(value, str) and value[:1] in {"=", "+", "-", "@", "\t", "\r"}:
        return "'" + value
    return value


def _parse_activity_date(param: str, end_of_day: bool = False):
    raw = request.args.get(param, "").strip()
    if not raw:
        return None
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        if end_of_day and len(raw) == 10:
            parsed += timedelta(days=1)
        return parsed
    except ValueError:
        raise ValidationError(f"{param} must be an ISO date or datetime.")


def _activity_timestamp(*values):
    for value in values:
        if isinstance(value, datetime):
            return value
        if value:
            try:
                return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
            except ValueError:
                continue
    return datetime.min.replace(tzinfo=timezone.utc)


def _activity_iso(value):
    stamp = _activity_timestamp(value)
    return None if stamp.year == 1 else stamp.isoformat()


def _collect_activity_logs(per_source_limit: int = 1000):
    """Merge audit, payment, webhook, and application investigation events."""
    from core.debug_trace import read_investigation_logs

    selected_source = request.args.get("source", "all").strip().lower() or "all"
    allowed_sources = {"all", "audit", "payment", "webhook", "application"}
    if selected_source not in allowed_sources:
        raise ValidationError("Unknown activity log source.")

    filters = _audit_query()
    actor_filter = request.args.get("actor", "").strip().lower()
    filters.pop("actor_id", None)
    # Search after normalizing all sources so the same query works for each log type.
    filters.pop("$or", None)
    date_from = _parse_activity_date("date_from")
    date_to = _parse_activity_date("date_to", end_of_day=True)
    events = []

    def append_event(source, timestamp, actor_id=None, actor_role=None, **fields):
        events.append({
            "source": source,
            "timestamp": _activity_iso(timestamp),
            "actor_id": str(actor_id) if actor_id else None,
            "actor_role": actor_role,
            "event_id": fields.get("event_id") or f"{source}:{len(events)}",
            **fields,
        })

    if selected_source in {"all", "audit"}:
        audit_cursor = get_collection(Collections.AUDIT_LOGS).find(
            filters, {"request_body": 0, "request_query": 0}
        ).sort("created_at", -1).limit(per_source_limit)
        for item in audit_cursor:
            append_event(
                "audit", item.get("created_at"), item.get("actor_id"), item.get("actor_role"),
                action=item.get("action"), module=item.get("module"),
                entity_type=item.get("entity_type"), entity_id=item.get("entity_id"),
                status_code=item.get("status_code"), request_method=item.get("request_method"),
                path=item.get("request_path"), request_id=item.get("request_id") or item.get("trace_id"),
                ip_address=item.get("ip_address"),
                message=item.get("action"), details={
                    "before_state": item.get("before_state"),
                    "after_state": item.get("after_state"),
                    "response_summary": item.get("response_summary"),
                    "source": item.get("source"),
                },
            )

    if selected_source in {"all", "payment"}:
        cursor = get_collection(Collections.PAYMENT_AUDIT_LOGS).find({}).sort("created_at", -1).limit(per_source_limit)
        for item in cursor:
            append_event(
                "payment", item.get("created_at") or item.get("timestamp"),
                item.get("actor_id"), item.get("actor_roles"),
                action=item.get("operation") or item.get("action"), module="payment",
                entity_type="payment", entity_id=item.get("payment_id"),
                outcome=item.get("outcome"), message=" ".join(str(v) for v in (item.get("operation"), item.get("outcome")) if v),
                details={key: item.get(key) for key in (
                    "provider", "request_summary", "provider_status", "provider_transaction_id",
                    "provider_response_code", "error_type", "error_code",
                ) if item.get(key) is not None},
            )

    if selected_source in {"all", "webhook"}:
        cursor = get_collection(Collections.ADDISPAY_WEBHOOK_LOGS).find({}).sort("received_at", -1).limit(per_source_limit)
        for item in cursor:
            append_event(
                "webhook", item.get("received_at") or item.get("processed_at"),
                item.get("actor_id"), "AddisPay",
                action=f"webhook_{item.get('outcome') or 'received'}", module="payment",
                entity_type="payment", entity_id=item.get("payment_id") or item.get("transaction_reference"),
                outcome=item.get("outcome"), message=item.get("detail") or item.get("outcome") or "Webhook received",
                event_id=str(item.get("_id") or ""),
                details={key: item.get(key) for key in (
                    "provider", "signature_source", "signature_valid", "transaction_reference", "payload",
                ) if item.get(key) is not None},
            )

    if selected_source in {"all", "application"}:
        for item in read_investigation_logs(limit=500):
            detail = item.get("details") or {}
            append_event(
                "application", item.get("timestamp"), item.get("user_id"), item.get("user_roles"),
                action=item.get("action"), module=item.get("logger") or item.get("module"),
                request_id=item.get("request_id"), request_method=item.get("method"),
                path=item.get("path"), status_code=item.get("status_code"),
                duration_ms=item.get("duration_ms"), level=item.get("level"),
                message=item.get("message"), details=detail,
            )

    # Resolve names in one query rather than one query per event.
    object_ids = set()
    for item in events:
        actor_id = item.get("actor_id")
        if actor_id and ObjectId.is_valid(actor_id):
            object_ids.add(ObjectId(actor_id))
    names = {}
    if object_ids:
        users = get_collection(Collections.USERS).find(
            {"_id": {"$in": list(object_ids)}},
            {"full_name": 1, "display_name": 1, "first_name": 1, "last_name": 1, "email": 1},
        )
        for user in users:
            names[str(user["_id"])] = (
                user.get("display_name") or user.get("full_name")
                or " ".join(part for part in (user.get("first_name"), user.get("last_name")) if part)
                or user.get("email")
            )

    query_text = request.args.get("q", "").strip().lower()
    filtered = []
    for item in events:
        actor_roles = item.get("actor_role")
        if isinstance(actor_roles, list):
            item["actor_role"] = ", ".join(actor_roles)
        item["actor_name"] = names.get(item.get("actor_id")) or (
            item.get("actor_role") if isinstance(item.get("actor_role"), str) else None
        ) or ("System" if not item.get("actor_id") else f"User {item['actor_id'][-6:]}")
        stamp = _activity_timestamp(item.get("timestamp"))
        if date_from and stamp < date_from:
            continue
        if date_to and stamp >= date_to:
            continue
        if actor_filter and actor_filter not in (item.get("actor_name") or "").lower() and actor_filter not in (item.get("actor_id") or "").lower():
            continue
        if filters.get("module") and filters["module"] != item.get("module"):
            continue
        if filters.get("action") and filters["action"] != item.get("action"):
            continue
        if query_text and query_text not in json.dumps(item, default=str, ensure_ascii=False).lower():
            continue
        filtered.append(item)

    filtered.sort(key=lambda item: _activity_timestamp(item.get("timestamp")), reverse=True)
    return filtered


def _serialize_contact_message(item):
    item["id"] = str(item.pop("_id"))
    for reply in item.get("replies", []):
        if reply.get("admin_id"):
            reply["admin_id"] = str(reply["admin_id"])
        if reply.get("sent_at"):
            reply["sent_at"] = reply["sent_at"].isoformat()
    for key in ("created_at", "updated_at"):
        if item.get(key):
            item[key] = item[key].isoformat()
    return item


@bp.get("/contact-messages")
@require_role("admin")
def list_contact_messages():
    status = request.args.get("status")
    query = {"status": status} if status in {"new", "in_progress", "replied", "closed"} else {}
    try:
        limit = min(max(int(request.args.get("limit", 100)), 1), 250)
    except ValueError:
        raise ValidationError("Limit must be a number.")
    items = list(get_collection(Collections.CONTACT_MESSAGES).find(query).sort("created_at", -1).limit(limit))
    return success([_serialize_contact_message(item) for item in items])


@bp.patch("/contact-messages/<message_id>")
@require_role("admin")
def update_contact_message(message_id):
    if not ObjectId.is_valid(message_id):
        raise ValidationError("Invalid contact message id.")
    body = _json()
    status = body.get("status")
    if status not in {"new", "in_progress", "replied", "closed"}:
        raise ValidationError("Status must be new, in_progress, replied, or closed.")
    result = get_collection(Collections.CONTACT_MESSAGES).update_one(
        {"_id": ObjectId(message_id)}, {"$set": {"status": status, "updated_at": utcnow()}}
    )
    if not result.matched_count:
        raise NotFoundError("Contact message not found.")
    return success({"id": message_id, "status": status}, message="Contact message updated.")


@bp.post("/contact-messages/<message_id>/reply")
@require_role("admin")
def reply_to_contact_message(message_id):
    if not ObjectId.is_valid(message_id):
        raise ValidationError("Invalid contact message id.")
    body = _json()
    reply_text = str(body.get("message") or "").strip()
    if not reply_text or len(reply_text) > 10000:
        raise ValidationError("Reply is required and must be at most 10000 characters.")

    collection = get_collection(Collections.CONTACT_MESSAGES)
    contact = collection.find_one({"_id": ObjectId(message_id)})
    if not contact:
        raise NotFoundError("Contact message not found.")
    original_subject = " ".join(str(contact.get("subject") or "Your message to Catchy Finote-hig").splitlines())
    subject = f"Re: {original_subject}"
    provider = get_email_provider()
    if getattr(provider, "is_mock", False):
        raise ValidationError("Email delivery is not configured. Set SMTP_HOST and the SMTP sender credentials before sending replies.")
    delivery = provider.send(
        to=contact["email"], subject=subject,
        html=f"<p>{reply_text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace(chr(10), '<br>')}</p>",
        text=reply_text,
    )
    if not delivery or not delivery.get("success"):
        raise ValidationError("Reply could not be delivered. Please try again.")

    now = utcnow()
    collection.update_one({"_id": contact["_id"]}, {
        "$push": {"replies": {"message": reply_text, "admin_id": ObjectId(g.current_user["id"]), "sent_at": now}},
        "$set": {"status": "replied", "updated_at": now},
    })
    return success({"id": message_id, "status": "replied"}, message="Reply sent.")


def _json() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ValidationError("Request body must be a JSON object.")
    return body


# ------------------------------------------------------------------
# Payment Toggle — FR-83 → FR-89
# ------------------------------------------------------------------
@bp.get("/payment-toggle")
@require_permission("payment_toggle.read")
def get_payment_toggle():
    return success(feature_flag_service.get_state())


@bp.post("/payment-toggle")
@require_permission("payment_toggle.update")
def set_payment_toggle():
    body = _json()
    scheduled_for = None
    if body.get("scheduled_for"):
        try:
            scheduled_for = datetime.fromisoformat(body["scheduled_for"])
        except ValueError:
            raise ValidationError("'scheduled_for' must be ISO 8601.")

    result = feature_flag_service.flip_toggle(
        scope=body.get("scope", "global"),
        enabled=bool(body.get("enabled", False)),
        reason=body.get("reason", ""),
        actor_id=g.current_user["id"],
        scheduled_for=scheduled_for,
    )
    return success(result, message="Payment toggle updated.")


@bp.get("/payment-toggle/logs")
@require_permission("payment_toggle.read")
def payment_toggle_logs():
    scope = request.args.get("scope")
    limit = int(request.args.get("limit", 100))
    return success(feature_flag_service.get_logs(scope=scope, limit=limit))




@bp.get("/notifications")
@require_permission("audit.read")
def list_notifications():
    limit = int(request.args.get("limit", 100))
    prefix = request.args.get("template_prefix")
    q: dict = {}
    if prefix:
        q["template_code"] = {"$regex": f"^{prefix}", "$options": "i"}
    items = list(
        get_collection(Collections.NOTIFICATIONS)
        .find(q).sort("created_at", -1).limit(limit)
    )
    for it in items:
        it["_id"] = str(it["_id"])
        it["recipient_id"] = str(it["recipient_id"])
    return success(items)

@bp.get("/audit-logs")
@require_permission("audit.read")
def list_audit_logs_route():
    """
    Paginated audit logs.

    Query: page, page_size (or legacy limit), module, action, actor
    """
    page, page_size = parse_pagination_args(request.args)
    q = _audit_query()

    items, meta = paginate_response(
        collection=get_collection(Collections.AUDIT_LOGS),
        query=q,
        projection={"request_body": 0, "request_query": 0},
        page=page,
        page_size=page_size,
        sort=[("created_at", -1)],
    )

    return success(items, meta={"pagination": meta})


@bp.get("/activity-logs")
@require_permission("audit.read")
def list_activity_logs_route():
    """Unified operational feed across audit, payment, webhook, and app logs."""
    page, page_size = parse_pagination_args(request.args)
    events = _collect_activity_logs()
    total = len(events)
    total_pages = max(1, (total + page_size - 1) // page_size)
    start = (page - 1) * page_size
    return success(events[start:start + page_size], meta={"pagination": {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
    }})


@bp.get("/activity-logs/export")
@require_permission("audit.read")
def export_activity_logs_route():
    """Export the currently selected unified log sources and filters as CSV."""
    fields = (
        "source", "timestamp", "actor_name", "actor_id", "actor_role", "module", "action",
        "entity_type", "entity_id", "outcome", "status_code", "request_method", "path",
        "request_id", "duration_ms", "message", "details",
    )
    events = _collect_activity_logs(per_source_limit=10000)

    def rows():
        yield "\ufeff"
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(fields)
        yield output.getvalue()
        output.seek(0)
        output.truncate(0)
        for event in events:
            writer.writerow([_audit_csv_value(event.get(field)) for field in fields])
            yield output.getvalue()
            output.seek(0)
            output.truncate(0)

    filename = f"system-activity-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.csv"
    return Response(
        stream_with_context(rows()),
        content_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@bp.get("/audit-logs/export")
@require_permission("audit.read")
def export_audit_logs_route():
    """Export filtered audit entries as Excel-friendly UTF-8 CSV."""
    fields = (
        ("created_at", "timestamp"),
        ("actor_id", "actor_id"),
        ("actor_role", "actor_role"),
        ("module", "module"),
        ("action", "action"),
        ("entity_type", "entity_type"),
        ("entity_id", "entity_id"),
        ("request_method", "request_method"),
        ("request_path", "request_path"),
        ("status_code", "status_code"),
        ("source", "source"),
        ("ip_address", "ip_address"),
        ("before_state", "before_state"),
        ("after_state", "after_state"),
    )
    cursor = get_collection(Collections.AUDIT_LOGS).find(_audit_query()).sort("created_at", -1)

    def rows():
        yield "\ufeff"
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow([label for _, label in fields])
        yield output.getvalue()
        output.seek(0)
        output.truncate(0)
        for item in cursor:
            writer.writerow([_audit_csv_value(item.get(key)) for key, _ in fields])
            yield output.getvalue()
            output.seek(0)
            output.truncate(0)

    filename = f"audit-trail-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.csv"
    return Response(
        stream_with_context(rows()),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

# @bp.get("/audit-logs")
# @require_permission("audit.read")
# def list_audit_logs_route():
#     module = request.args.get("module")
#     limit = int(request.args.get("limit", 200))
#     items = list_audit_logs(module=module, limit=limit)
#     for it in items:
#         it["_id"] = str(it["_id"])
#         if it.get("actor_id"):
#             it["actor_id"] = str(it["actor_id"])
#     return success(items)



@bp.get("/ai/status")
@require_permission("audit.read")
def ai_status():
    from services.rag.gemini_client import health
    return success(health())

@bp.get("/ai/query-logs")
@require_permission("audit.read")
def list_ai_query_logs():
    #  Point to the new AI_USAGE_EVENTS collection
    logs_col = get_collection(Collections.AI_USAGE_EVENTS)
    limit = int(request.args.get("limit", 100))
    
    # Fetch newest logs
    items = list(logs_col.find().sort("created_at", -1).limit(limit))
    
    # Format ObjectIds to strings for the frontend
    for it in items:
        it["_id"] = str(it["_id"])
        if it.get("user_id"):
            it["user_id"] = str(it["user_id"])
        if it.get("org_id"):
            it["org_id"] = str(it["org_id"])
            
    return success(items)



@bp.get("/analytics")
@require_permission("audit.read")
def analytics():
    """Aggregated KPIs + time series for the admin dashboard."""
    return success(get_dashboard_analytics())    




@bp.get("/lawyer-verification")
@require_permission("user.read")
def list_lawyer_verification():
    from core.collections import Collections
    from core.database import get_collection

    q = (request.args.get("q") or "").strip()
    filter_ = request.args.get("filter", "all")

    query = {"user_type": "lawyer", "deleted_at": None}
    if q:
        query["$or"] = [
            {"full_name": {"$regex": q, "$options": "i"}},
            {"email":     {"$regex": q, "$options": "i"}},
        ]

    users = list(get_collection(Collections.USERS).find(
        query,
        {"full_name": 1, "email": 1, "kyc_status": 1, "credential_status": 1,
         "profile_completeness": 1, "verified_credential_count": 1,
         "pending_credential_count": 1, "is_verified": 1, "is_publicly_visible": 1},
    ).limit(200))

    def keep(u):
        if filter_ == "verified":
            return bool(u.get("is_verified"))
        if filter_ == "pending":
            return (u.get("profile_completeness") or 0) == 100 and not u.get("is_verified")
        if filter_ == "incomplete":
            return (u.get("profile_completeness") or 0) < 100
        return True

    out = []
    for u in users:
        if not keep(u):
            continue
        u["_id"] = str(u["_id"])
        out.append(u)
    return success(out)


# ------------------------------------------------------------------
# Investigation & Trace Logs (enable/disable + structured log search)
# ------------------------------------------------------------------
@bp.get("/trace-logs/config")
@require_permission("audit.read")
def get_trace_logs_config():
    from core.debug_trace import get_trace_config
    return success(get_trace_config())


@bp.post("/trace-logs/config")
@require_permission("setting.update")
def update_trace_logs_config():
    from core.audit import write_audit
    from core.debug_trace import get_trace_config, set_trace_config

    body = _json()
    before = get_trace_config()
    after = set_trace_config(
        enabled=body.get("enabled") if "enabled" in body else None,
        full_body=body.get("full_body") if "full_body" in body else None,
        log_options=body.get("log_options") if "log_options" in body else None,
        actor_id=g.current_user["id"],
    )
    write_audit(
        module="system",
        action="trace_log_config_updated",
        entity_type="trace_log",
        before_state=before,
        after_state=after,
        actor_id=ObjectId(g.current_user["id"]),
    )
    return success(after, message="Trace logging configuration updated.")


@bp.get("/trace-logs")
@require_permission("audit.read")
def list_trace_logs():
    from core.debug_trace import get_trace_config, read_investigation_logs, summarize_investigation_logs

    try:
        limit = min(max(int(request.args.get("limit", 100)), 1), 500)
        status_min = int(request.args["status_min"]) if request.args.get("status_min") else None
    except ValueError:
        raise ValidationError("Log limit and status filter must be numbers.")

    items = read_investigation_logs(
        limit=limit,
        level=request.args.get("level"),
        request_id=request.args.get("request_id"),
        user_id=request.args.get("user_id"),
        q=request.args.get("q"),
        method=request.args.get("method"),
        status_min=status_min,
        category=request.args.get("category"),
    )
    return success({"config": get_trace_config(), "items": items, "summary": summarize_investigation_logs()})


@bp.get("/system-monitoring")
@require_permission("audit.read")
def system_monitoring():
    """Live application/dependency health and recent request metrics."""
    from core.debug_trace import read_investigation_logs
    from core.database import MongoDB
    from core.cache import get_redis
    import time

    now = time.time()
    entries = read_investigation_logs(limit=500)
    buckets = {}
    for minute_offset in range(59, -1, -1):
        minute = int(now // 60) - minute_offset
        buckets[minute] = {"time": datetime.fromtimestamp(minute * 60).isoformat(), "requests": 0, "errors": 0, "p95_ms": 0}
    durations = {minute: [] for minute in buckets}
    for entry in entries:
        if entry.get("action") != "http_response":
            continue
        try:
            stamp = datetime.fromisoformat(str(entry.get("timestamp")).replace("Z", "+00:00"))
            minute = int(stamp.timestamp() // 60)
        except (TypeError, ValueError):
            continue
        if minute not in buckets:
            continue
        buckets[minute]["requests"] += 1
        status = int(entry.get("status_code") or 0)
        if status >= 500:
            buckets[minute]["errors"] += 1
        try:
            durations[minute].append(float(entry.get("duration_ms") or 0))
        except (TypeError, ValueError):
            pass
    for minute, values in durations.items():
        if values:
            values.sort()
            buckets[minute]["p95_ms"] = round(values[min(len(values) - 1, int(len(values) * .95))], 1)
            buckets[minute]["p99_ms"] = round(values[min(len(values) - 1, int(len(values) * .99))], 1)

    services = {}
    try:
        services["mongodb"] = "healthy" if MongoDB.get().ping() else "degraded"
    except Exception:
        services["mongodb"] = "unavailable"
    try:
        redis_client = get_redis()
        services["redis"] = "healthy" if redis_client and redis_client.ping() else "unavailable"
    except Exception:
        services["redis"] = "unavailable"
    recent = list(reversed(entries))
    all_durations = []
    for entry in entries:
        if entry.get("action") != "http_response":
            continue
        try:
            all_durations.append(float(entry.get("duration_ms") or 0))
        except (TypeError, ValueError):
            continue
    all_durations.sort()
    def percentile(p):
        return round(all_durations[min(len(all_durations) - 1, int(len(all_durations) * p))], 1) if all_durations else 0
    from core.system_metrics import get_host_metrics
    host = get_host_metrics(current_app.config.get("CELERY_BROKER_URL"))
    services["celery_broker"] = "healthy" if host["queue_depth"] is not None else "unavailable"
    return success({
        "services": services,
        "host": host,
        "latency_ms": {"p95": percentile(.95), "p99": percentile(.99)},
        "series": list(buckets.values()),
        "totals": {
            "requests_60m": sum(point["requests"] for point in buckets.values()),
            "errors_60m": sum(point["errors"] for point in buckets.values()),
            "error_rate_60m": round(100 * sum(point["errors"] for point in buckets.values()) / max(1, sum(point["requests"] for point in buckets.values())), 2),
        },
        "events": recent[-100:],
        "updated_at": datetime.utcnow().isoformat() + "Z",
    })
