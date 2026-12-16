# backend/api/v1/lawyer_dashboard_routes.py
"""Lawyer dashboard analytics — SRS dashboard."""

from datetime import datetime, timedelta, timezone
from bson import ObjectId
from flask import Blueprint, g

from core.collections import Collections
from core.database import get_collection
from core.permissions import require_permission
from core.response import success
from core.logger import get_logger

log = get_logger(__name__)

bp = Blueprint("lawyer_dashboard", __name__)


def _col(name):
    return get_collection(name)


def _now():
    return datetime.now(timezone.utc)


def _months_back(n):
    now = _now()
    y, m = now.year, now.month
    out = []
    for _ in range(n):
        out.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    return list(reversed(out))


def _lawyer_or(user_id):
    """Match docs where the lawyer reference lives under any of these keys."""
    return {
        "$or": [
            {"lawyer_id": user_id},
            {"provider_id": user_id},
            {"owner_id": user_id},
            {"user_id": user_id},
            {"issued_by": user_id},
            {"issuer_id": user_id},
        ]
    }


def _status_breakdown(col, match, status_field="status"):
    """Group docs by status → {status: count}. Normalizes underscore keys to spaces."""
    pipeline = [
        {"$match": match},
        {"$group": {"_id": f"${status_field}", "count": {"$sum": 1}}},
    ]
    out = {}
    for r in col.aggregate(pipeline):
        key = str(r["_id"] or "unknown").strip().lower().replace("_", " ")
        out[key] = r["count"]
    return out


def _mode_breakdown(col, match):
    """Group consultations by mode / type → {video|voice|audio|chat: count}."""
    pipeline = [
        {"$match": match},
        {"$group": {
            "_id": {"$ifNull": ["$mode", {"$ifNull": ["$type", "$consultation_type"]}]},
            "count": {"$sum": 1},
        }},
    ]
    out = {}
    for r in col.aggregate(pipeline):
        key = str(r["_id"] or "unknown").strip().lower().replace("_", " ")
        out[key] = r["count"]
    return out


@bp.get("/analytics")
@require_permission("document.read")
def analytics():
    user_id = ObjectId(str(g.current_user["id"]))

    cases_col    = _col(Collections.CASES)
    invoices_col = _col(Collections.INVOICES)
    appts_col    = _col(Collections.APPOINTMENTS)
    consults_col = _col(Collections.CONSULTATIONS)

    amount_expr = {"$sum": {"$ifNull": [
        "$total_minor",
        {"$ifNull": ["$amount_minor", {"$ifNull": ["$total", 0]}]},
    ]}}

    # ── Breakdowns ──────────────────────────────────────────
    case_base    = {**_lawyer_or(user_id), "deleted_at": None}
    invoice_base = {**_lawyer_or(user_id)}
    appt_base    = {**_lawyer_or(user_id)}
    consult_base = {**_lawyer_or(user_id)}

    case_breakdown    = _status_breakdown(cases_col,    case_base)
    case_priority     = _status_breakdown(cases_col,    case_base, status_field="priority")
    invoice_breakdown = _status_breakdown(invoices_col, invoice_base)
    invoice_ref_type  = _status_breakdown(invoices_col, invoice_base, status_field="reference_type")
    appt_breakdown    = _status_breakdown(appts_col,    appt_base)
    consult_breakdown = _status_breakdown(consults_col, consult_base)
    consult_mode      = _mode_breakdown(consults_col,   consult_base)

    total_cases = sum(case_breakdown.values())

    # ── Money totals ────────────────────────────────────────
    paid = list(invoices_col.aggregate([
        {"$match": {**_lawyer_or(user_id), "status": "paid"}},
        {"$group": {"_id": None, "sum": amount_expr}},
    ]))
    unpaid = list(invoices_col.aggregate([
        {"$match": {**_lawyer_or(user_id), "status": {"$in": ["issued", "partially_paid", "unpaid", "overdue"]}}},
        {"$group": {"_id": None, "sum": {"$sum": {"$max": [0, {"$subtract": [
            {"$ifNull": ["$total_minor", {"$ifNull": ["$amount_minor", {"$ifNull": ["$total", 0]}]}]},
            {"$ifNull": ["$amount_paid_minor", 0]},
        ]}]}}}},
    ]))

    kpis = {
        "total_cases": total_cases,
        "open_cases": case_breakdown.get("open", 0),
        "total_revenue_minor": (paid[0]["sum"]   if paid   else 0) or 0,
        "outstanding_minor":   (unpaid[0]["sum"] if unpaid else 0) or 0,
        "updated_at": _now().isoformat(),
    }

    # ── Revenue & workload by month (12) ────────────────────
    revenue_by_month = []
    workload_by_month = []
    for y, m in _months_back(12):
        start = datetime(y, m, 1, tzinfo=timezone.utc)
        ny, nm = (y + 1, 1) if m == 12 else (y, m + 1)
        end = datetime(ny, nm, 1, tzinfo=timezone.utc)
        month_label = f"{y:04d}-{m:02d}"

        paid_rows = list(invoices_col.aggregate([
            {"$match": {
                **_lawyer_or(user_id),
                "status": "paid",
                "created_at": {"$gte": start, "$lt": end},
            }},
            {"$group": {"_id": None, "sum": amount_expr}},
        ]))
        billed_rows = list(invoices_col.aggregate([
            {"$match": {
                **_lawyer_or(user_id),
                "status": {"$nin": ["void", "refunded", "draft"]},
                "created_at": {"$gte": start, "$lt": end},
            }},
            {"$group": {"_id": None, "sum": amount_expr}},
        ]))
        revenue_by_month.append({
            "month": month_label,
            "total_minor": (paid_rows[0]["sum"] if paid_rows else 0) or 0,
            "billed_minor": (billed_rows[0]["sum"] if billed_rows else 0) or 0,
        })

        workload_by_month.append({
            "month": month_label,
            "cases": cases_col.count_documents({**case_base, "created_at": {"$gte": start, "$lt": end}}),
            "consultations": consults_col.count_documents({**consult_base, "created_at": {"$gte": start, "$lt": end}}),
            "appointments": appts_col.count_documents({**appt_base, "created_at": {"$gte": start, "$lt": end}}),
        })

    # ── Activity by day (Last 30 days) ──────────────────────
    activity_by_day = []
    for i in range(29, -1, -1):
        day = _now() - timedelta(days=i)
        # Normalize to midnight UTC
        d0 = day.replace(hour=0, minute=0, second=0, microsecond=0)
        d1 = d0 + timedelta(days=1)

        c = consults_col.count_documents({
            **_lawyer_or(user_id),
            "created_at": {"$gte": d0, "$lt": d1},
        })
        a = appts_col.count_documents({
            **_lawyer_or(user_id),
            "created_at": {"$gte": d0, "$lt": d1},
        })
        k = cases_col.count_documents({
            **case_base,
            "created_at": {"$gte": d0, "$lt": d1},
        })
        activity_by_day.append({
            "date": d0.date().isoformat(),
            "consultations": c,
            "appointments": a,
            "cases": k,
        })

    # ── Case status (array form for the donut) ──────────────
    case_status = [{"status": k, "count": v} for k, v in case_breakdown.items()]

    # ── Ratings summary ─────────────────────────────────────
    ratings_summary = None
    try:
        from models.rating import aggregate_for_ratee
        ratings_summary = aggregate_for_ratee(user_id)
    except Exception as e:
        log.warning(f"Failed to aggregate ratings for lawyer {user_id}: {e}")

    return success({
        "kpis": kpis,
        "case_breakdown":            case_breakdown,
        "case_priority":             case_priority,
        "invoice_breakdown":         invoice_breakdown,
        "invoice_ref_type":          invoice_ref_type,
        "appt_breakdown":            appt_breakdown,
        "consult_breakdown":         consult_breakdown,
        "consult_mode":              consult_mode,
        "revenue_by_month":          revenue_by_month,
        "workload_by_month":         workload_by_month,
        "activity_by_day":           activity_by_day,
        "case_status":               case_status,
        "ratings":                   ratings_summary,
    })