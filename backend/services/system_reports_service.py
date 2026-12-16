"""System-wide, date-filtered management reports."""

from datetime import datetime, timezone

from core.collections import Collections
from core.database import get_db


REPORT_TITLES = {
    "overview": "Platform overview",
    "users": "User summary",
    "operations": "Operational summary",
    "finance": "Finance summary",
    "audit": "Audit activity summary",
}


def _count_rows(collection, date_query):
    rows = collection.aggregate([
        {"$match": date_query},
        {"$group": {"_id": {"status": {"$ifNull": ["$status", "unknown"]}}, "count": {"$sum": 1}}},
        {"$sort": {"_id.status": 1}},
    ])
    return list(rows)


def _grouped_status(db, collection_names, date_query):
    output = []
    for label, collection_name in collection_names:
        for row in _count_rows(db[collection_name], date_query):
            output.append({
                "area": label,
                "status": row.get("_id", {}).get("status") or "unknown",
                "count": int(row.get("count") or 0),
            })
    return output


def build_report(report_type: str, start: datetime, end: datetime) -> dict:
    """Build an aggregate-only report. No user-level PII is included."""
    db = get_db()
    date_query = {"created_at": {"$gte": start, "$lt": end}}
    columns = ["area", "status", "count"]

    if report_type == "users":
        rows = list(db[Collections.USERS].aggregate([
            {"$match": {**date_query, "deleted_at": None}},
            {"$group": {"_id": {"role": {"$ifNull": ["$user_type", "unknown"]}, "status": {"$ifNull": ["$status", "unknown"]}}, "count": {"$sum": 1}}},
            {"$sort": {"_id.role": 1, "_id.status": 1}},
        ]))
        rows = [{"area": r.get("_id", {}).get("role", "unknown"), "status": r.get("_id", {}).get("status", "unknown"), "count": int(r.get("count") or 0)} for r in rows]
    elif report_type == "operations":
        rows = _grouped_status(db, [
            ("Cases", Collections.CASES),
            ("Appointments", Collections.APPOINTMENTS),
            ("Consultations", Collections.CONSULTATIONS),
            ("Documents", Collections.DOCUMENTS),
            ("Service requests", Collections.SERVICE_REQUESTS),
        ], date_query)
    elif report_type == "finance":
        rows = list(db[Collections.INVOICES].aggregate([
            {"$match": date_query},
            {"$group": {"_id": {"status": {"$ifNull": ["$status", "unknown"]}, "currency": {"$ifNull": ["$currency", "ETB"]}}, "count": {"$sum": 1}, "gross_minor": {"$sum": {"$ifNull": ["$total_minor", 0]}}, "paid_minor": {"$sum": {"$ifNull": ["$amount_paid_minor", 0]}}}},
            {"$sort": {"_id.currency": 1, "_id.status": 1}},
        ]))
        rows = [{"area": r.get("_id", {}).get("currency", "ETB"), "status": r.get("_id", {}).get("status", "unknown"), "count": int(r.get("count") or 0), "gross_minor": int(r.get("gross_minor") or 0), "paid_minor": int(r.get("paid_minor") or 0)} for r in rows]
        columns = ["area", "status", "count", "gross_minor", "paid_minor"]
    elif report_type == "audit":
        rows = list(db[Collections.AUDIT_LOGS].aggregate([
            {"$match": date_query},
            {"$group": {"_id": {"module": {"$ifNull": ["$module", "unknown"]}, "action": {"$ifNull": ["$action", "unknown"]}}, "count": {"$sum": 1}}},
            {"$sort": {"count": -1, "_id.module": 1}},
            {"$limit": 500},
        ]))
        rows = [{"area": r.get("_id", {}).get("module", "unknown"), "status": r.get("_id", {}).get("action", "unknown"), "count": int(r.get("count") or 0)} for r in rows]
    else:
        rows = _grouped_status(db, [
            ("Users", Collections.USERS),
            ("Cases", Collections.CASES),
            ("Appointments", Collections.APPOINTMENTS),
            ("Consultations", Collections.CONSULTATIONS),
            ("Invoices", Collections.INVOICES),
            ("Service requests", Collections.SERVICE_REQUESTS),
        ], date_query)

    total = sum(int(row.get("count") or 0) for row in rows)
    return {
        "report_type": report_type,
        "title": REPORT_TITLES[report_type],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "period": {"from": start.isoformat(), "to": end.isoformat()},
        "summary": {"groups": len(rows), "records": total},
        "columns": columns,
        "rows": rows,
    }
