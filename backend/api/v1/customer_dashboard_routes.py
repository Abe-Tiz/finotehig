# backend/api/v1/customer_dashboard_routes.py
from datetime import datetime, timedelta, timezone
from bson import ObjectId
from flask import Blueprint, g
from core.collections import Collections
from core.database import get_collection
from core.permissions import require_authentication
from core.response import success

bp = Blueprint("customer_dashboard", __name__)

def _col(name): return get_collection(name)
def _now(): return datetime.now(timezone.utc)

def _customer_or(user_id):
    return {"$or": [{"customer_id": user_id}, {"client_id": user_id}, {"payer_id": user_id}]}

@bp.get("/analytics")
@require_authentication
def analytics():
    user_id = ObjectId(str(g.current_user["id"]))
    
    # 1. Fetch Stats
    cases_col = _col(Collections.CASES)
    appts_col = _col(Collections.APPOINTMENTS)
    consults_col = _col(Collections.CONSULTATIONS)
    wallets_col = _col(Collections.WALLETS)
    
    base = {**_customer_or(user_id)}
    
    active_cases = cases_col.count_documents({**base, "status": {"$in": ["open", "in_progress"]}, "deleted_at": None})
    upcoming_appts = appts_col.count_documents({**base, "status": {"$in": ["pending", "confirmed"]}, "scheduled_start": {"$gte": _now()}})
    active_consults = consults_col.count_documents({**base, "status": {"$in": ["requested", "accepted", "in_progress"]}})
    
    wallet = wallets_col.find_one({"user_id": user_id})
    wallet_balance = wallet.get("balance_minor", 0) if wallet else 0

    # 2. Next Appointment
    next_appt = appts_col.find_one(
        {**base, "status": {"$in": ["pending", "confirmed"]}, "scheduled_start": {"$gte": _now()}},
        sort=[("scheduled_start", 1)]
    )
    next_appt_data = None
    if next_appt:
        lawyer = _col(Collections.USERS).find_one({"_id": next_appt["lawyer_id"]}, {"full_name": 1})
        next_appt_data = {
            "id": str(next_appt["_id"]),
            "lawyer_name": lawyer.get("full_name", "Lawyer") if lawyer else "Lawyer",
            "scheduled_start": next_appt["scheduled_start"].isoformat(),
            "mode": next_appt.get("appointment_type", "in_person"),
            "status": next_appt.get("status"),
        }

    # 3. Recent Cases
    recent_cases = list(cases_col.find({**base, "deleted_at": None}).sort("updated_at", -1).limit(3))
    formatted_cases = []
    for c in recent_cases:
        lawyer = _col(Collections.USERS).find_one({"_id": c["lawyer_id"]}, {"full_name": 1})
        formatted_cases.append({
            "id": str(c["_id"]), "title": c["title"], "case_number": c.get("case_number", ""),
            "status": c.get("status", "open"), "lawyer_name": lawyer.get("full_name", "Lawyer") if lawyer else "Lawyer",
            "updated_at": c["updated_at"].isoformat() if c.get("updated_at") else None,
        })

    # 4. Recent Messages (Mocked for brevity, implement similar to above)
    recent_messages = [
        {"id": "1", "sender": "Jane Lawyer", "preview": "I reviewed the contract...", "time": _now().isoformat()}
    ]

    # 5. Activity Chart (Last 7 days)
    activity_by_day = []
    for i in range(6, -1, -1):
        day = _now() - timedelta(days=i)
        d0 = day.replace(hour=0, minute=0, second=0, microsecond=0)
        d1 = d0 + timedelta(days=1)
        a = appts_col.count_documents({**base, "created_at": {"$gte": d0, "$lt": d1}})
        c = consults_col.count_documents({**base, "created_at": {"$gte": d0, "$lt": d1}})
        activity_by_day.append({"date": d0.date().isoformat(), "appointments": a, "consultations": c})

    return success({
        "stats": {
            "active_cases": active_cases, "upcoming_appts": upcoming_appts,
            "active_consults": active_consults, "wallet_balance_minor": wallet_balance,
        },
        "next_appointment": next_appt_data,
        "recent_cases": formatted_cases,
        "recent_messages": recent_messages,
        "charts": {
            "activity_by_day": activity_by_day,
            "case_breakdown": {"open": 2, "in progress": 1, "closed": 1} # Replace with actual DB aggregation
        }
    })