"""
Admin analytics — aggregate KPIs, fiduciary custody, compliance queues, and time-series.
All reads only. Never raises.
"""

from datetime import datetime, timedelta, timezone
from core.collections import Collections
from core.database import get_db


def _now():
    return datetime.now(timezone.utc)


def _month_key(dt):
    return dt.strftime("%Y-%m")


def _last_12_months():
    """Return the list of the last 12 YYYY-MM strings, oldest first."""
    now = _now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    months = []
    for i in range(11, -1, -1):
        y = now.year
        m = now.month - i
        while m <= 0:
            m += 12
            y -= 1
        months.append(f"{y}-{m:02d}")
    return months


def _last_30_days():
    today = _now().date()
    return [(today - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]


def _safe_count(col, query: dict) -> int:
    try:
        return int(col.count_documents(query))
    except Exception:
        return 0


# -------------------------------------------------------------------
# Public entry
# -------------------------------------------------------------------
def get_dashboard_analytics():
    try:
        db = get_db()
    except Exception:
        return _empty()

    try:
        # ── People & Verification ───────────────────────────────────
        users_col = db[Collections.USERS]
        total_users = _safe_count(users_col, {"deleted_at": None})
        active_users = _safe_count(users_col, {"status": "active", "deleted_at": None})
        suspended_users = _safe_count(users_col, {"status": "suspended", "deleted_at": None})
        total_lawyers = _safe_count(users_col, {"user_type": "lawyer", "deleted_at": None})
        total_customers = _safe_count(users_col, {"user_type": "customer", "deleted_at": None})
        verified_lawyers = _safe_count(
            users_col, {"user_type": "lawyer", "is_verified": True, "deleted_at": None}
        )
        if verified_lawyers == 0:
            verified_lawyers = _safe_count(
                db[Collections.LAWYER_PROFILES], {"verification_status": "verified"}
            )

        pending_kyc = _safe_count(db[Collections.KYC_VERIFICATIONS], {"status": "pending"})
        pending_credentials = _safe_count(
            db[Collections.LAWYER_CREDENTIALS], {"status": "pending"}
        )
        flagged_ratings = _safe_count(db[Collections.RATING_REPORTS], {"status": "pending"})

        # ── Cases, Consultations, Appointments, Documents ───────────
        total_cases = _safe_count(db[Collections.CASES], {})
        open_cases = _safe_count(
            db[Collections.CASES], {"status": {"$in": ["open", "in_progress"]}}
        )
        closed_cases = _safe_count(db[Collections.CASES], {"status": "closed"})
        total_appointments = _safe_count(db[Collections.APPOINTMENTS], {})
        upcoming_appointments = _safe_count(
            db[Collections.APPOINTMENTS],
            {"status": {"$in": ["pending", "confirmed", "rescheduled", "in_progress"]}},
        )
        total_consultations = _safe_count(db[Collections.CONSULTATIONS], {})
        active_consultations = _safe_count(
            db[Collections.CONSULTATIONS],
            {"status": {"$in": ["requested", "accepted", "in_progress"]}},
        )
        total_documents = _safe_count(db[Collections.DOCUMENTS], {"deleted_at": None})

        # ── Revenue & Invoices ──────────────────────────────────────
        inv_col = db[Collections.INVOICES]
        revenue_rows = list(
            inv_col.aggregate([
                {"$match": {"status": "paid"}},
                {"$group": {"_id": None, "total": {"$sum": {
                    "$subtract": [
                        {"$ifNull": ["$total_minor", 0]},
                        {"$ifNull": ["$refunded_minor", 0]},
                    ]
                }}}},
            ])
        )
        total_revenue_minor = int(revenue_rows[0]["total"]) if revenue_rows else 0

        outstanding_rows = list(
            inv_col.aggregate([
                {"$match": {"status": {"$in": ["issued", "partially_paid"]}}},
                {
                    "$group": {
                        "_id": None,
                        "total": {
                            "$sum": {
                                "$subtract": [
                                    {"$ifNull": ["$total_minor", 0]},
                                    {"$ifNull": ["$amount_paid_minor", 0]},
                                ]
                            }
                        },
                    }
                },
            ])
        )
        outstanding_minor = max(0, int(outstanding_rows[0]["total"])) if outstanding_rows else 0

        # ── Wallets & Fiduciary Custody ─────────────────────────────
        wallet_rows = list(
            db[Collections.WALLETS].aggregate([
                {
                    "$group": {
                        "_id": None,
                        "total_wallets": {"$sum": 1},
                        "active_wallets": {
                            "$sum": {"$cond": [{"$eq": ["$status", "active"]}, 1, 0]}
                        },
                        "frozen_wallets": {
                            "$sum": {"$cond": [{"$eq": ["$status", "frozen"]}, 1, 0]}
                        },
                        "wallet_float_minor": {"$sum": {"$ifNull": ["$balance_minor", 0]}},
                        "escrow_locked_minor": {"$sum": {"$ifNull": ["$escrow_locked_minor", 0]}},
                        "pending_withdrawal_minor": {
                            "$sum": {"$ifNull": ["$pending_withdrawal_minor", 0]}
                        },
                        "lifetime_earnings_minor": {
                            "$sum": {"$ifNull": ["$lifetime_earnings_minor", 0]}
                        },
                    }
                }
            ])
        )
        ws = wallet_rows[0] if wallet_rows else {}

        # ── Withdrawals, Refunds & Escrow Disputes ──────────────────
        wd_col = db[Collections.WITHDRAWAL_REQUESTS]
        wd_rows = list(
            wd_col.aggregate([
                {"$match": {"status": {"$in": ["requested", "pending"]}}},
                {"$group": {"_id": None, "count": {"$sum": 1}, "total": {"$sum": "$amount_minor"}}},
            ])
        )
        pending_withdrawals_count = int(wd_rows[0]["count"]) if wd_rows else 0
        pending_withdrawals_minor = int(wd_rows[0]["total"]) if wd_rows else 0

        pending_refunds_count = _safe_count(db[Collections.REFUNDS], {"status": "requested"})
        sr_col = db[Collections.SERVICE_REQUESTS]
        disputed_escrows_count = _safe_count(sr_col, {"escrow_status": "disputed"})
        active_escrows_count = _safe_count(
            sr_col, {"payment_status": "paid", "escrow_status": {"$in": ["held", "awaiting_review", "in_escrow"]}}
        )
        paid_services_count = _safe_count(sr_col, {"payment_status": "paid"})

        # ── Revenue by month (12 months) ────────────────────────────
        months = _last_12_months()
        revenue_by_month = {m: 0 for m in months}
        since = datetime.strptime(months[0] + "-01", "%Y-%m-%d").replace(tzinfo=timezone.utc)

        for inv in inv_col.find(
            {"status": "paid", "paid_at": {"$gte": since}},
            {"total_minor": 1, "refunded_minor": 1, "paid_at": 1},
        ):
            key = _month_key(inv.get("paid_at") or _now())
            if key in revenue_by_month:
                revenue_by_month[key] += max(0, int(inv.get("total_minor") or 0) - int(inv.get("refunded_minor") or 0))

        # ── User growth by month (12 months) ────────────────────────
        users_by_month = {m: 0 for m in months}
        for u in users_col.find({"created_at": {"$gte": since}}, {"created_at": 1}):
            key = _month_key(u.get("created_at") or _now())
            if key in users_by_month:
                users_by_month[key] += 1

        # ── Case status distribution ────────────────────────────────
        case_status = {
            r["_id"] or "unknown": r["count"]
            for r in db[Collections.CASES].aggregate(
                [{"$group": {"_id": "$status", "count": {"$sum": 1}}}]
            )
        }

        # ── Consultations + appointments per day (30 days) ──────────
        days = _last_30_days()
        consults_by_day = {d: 0 for d in days}
        appts_by_day = {d: 0 for d in days}
        since_30 = _now() - timedelta(days=30)

        for c in db[Collections.CONSULTATIONS].find(
            {"created_at": {"$gte": since_30}}, {"created_at": 1}
        ):
            key = (c.get("created_at") or _now()).date().isoformat()
            if key in consults_by_day:
                consults_by_day[key] += 1

        for a in db[Collections.APPOINTMENTS].find(
            {"created_at": {"$gte": since_30}}, {"created_at": 1}
        ):
            key = (a.get("created_at") or _now()).date().isoformat()
            if key in appts_by_day:
                appts_by_day[key] += 1

        # ── Top 5 lawyers by earnings ───────────────────────────────
        top_rows = list(
            inv_col.aggregate([
                {"$match": {"status": "paid"}},
                {"$group": {"_id": "$issuer_id", "total": {"$sum": {
                    "$subtract": [
                        {"$ifNull": ["$total_minor", 0]},
                        {"$ifNull": ["$refunded_minor", 0]},
                    ]
                }}}},
                {"$sort": {"total": -1}},
                {"$limit": 5},
            ])
        )
        top_lawyers = []
        for r in top_rows:
            uid = r["_id"]
            if not uid:
                continue
            try:
                from bson import ObjectId
                u = users_col.find_one({"_id": ObjectId(uid)}, {"full_name": 1, "email": 1})
            except Exception:
                u = None
            top_lawyers.append({
                "user_id": str(uid),
                "full_name": (u or {}).get("full_name") or "Unknown",
                "email": (u or {}).get("email"),
                "total_minor": int(r["total"]),
            })

        # ── AI activity ─────────────────────────────────────────────
        ai_queries_30d = _safe_count(
            db[Collections.AI_USAGE_EVENTS], {"created_at": {"$gte": since_30}}
        )
        if ai_queries_30d == 0:
            ai_queries_30d = _safe_count(
                db[Collections.AI_QUERY_LOGS], {"created_at": {"$gte": since_30}}
            )

        # ── Notifications today ─────────────────────────────────────
        start_today = _now().replace(hour=0, minute=0, second=0, microsecond=0)
        notifications_today = _safe_count(
            db[Collections.NOTIFICATIONS], {"created_at": {"$gte": start_today}}
        )

        # ── Recent Audit Events ─────────────────────────────────────
        recent_audit_logs = []
        try:
            for item in (
                db[Collections.AUDIT_LOGS]
                .find({}, {"module": 1, "action": 1, "entity_type": 1, "actor_email": 1, "actor_id": 1, "created_at": 1})
                .sort("created_at", -1)
                .limit(6)
            ):
                recent_audit_logs.append({
                    "_id": str(item["_id"]),
                    "module": item.get("module"),
                    "action": item.get("action"),
                    "entity_type": item.get("entity_type"),
                    "actor_email": item.get("actor_email"),
                    "actor_id": str(item["actor_id"]) if item.get("actor_id") else None,
                    "created_at": item["created_at"].isoformat() if item.get("created_at") else None,
                })
        except Exception:
            pass

        return {
            "kpis": {
                "total_users": total_users,
                "active_users": active_users,
                "suspended_users": suspended_users,
                "total_lawyers": total_lawyers,
                "total_customers": total_customers,
                "verified_lawyers": verified_lawyers,
                "pending_kyc": pending_kyc,
                "pending_credentials": pending_credentials,
                "flagged_ratings": flagged_ratings,
                "total_cases": total_cases,
                "open_cases": open_cases,
                "closed_cases": closed_cases,
                "total_appointments": total_appointments,
                "upcoming_appointments": upcoming_appointments,
                "total_consultations": total_consultations,
                "active_consultations": active_consultations,
                "total_documents": total_documents,
                "total_revenue_minor": total_revenue_minor,
                "outstanding_minor": outstanding_minor,
                "total_wallets": int(ws.get("total_wallets") or 0),
                "active_wallets": int(ws.get("active_wallets") or 0),
                "frozen_wallets": int(ws.get("frozen_wallets") or 0),
                "wallet_float_minor": int(ws.get("wallet_float_minor") or 0),
                "escrow_locked_minor": int(ws.get("escrow_locked_minor") or 0),
                "pending_withdrawal_minor": int(ws.get("pending_withdrawal_minor") or 0),
                "lifetime_earnings_minor": int(ws.get("lifetime_earnings_minor") or 0),
                "pending_withdrawals_count": pending_withdrawals_count,
                "pending_withdrawals_minor": pending_withdrawals_minor,
                "pending_refunds_count": pending_refunds_count,
                "disputed_escrows_count": disputed_escrows_count,
                "active_escrows_count": active_escrows_count,
                "paid_services_count": paid_services_count,
                "ai_queries_30d": ai_queries_30d,
                "notifications_today": notifications_today,
                "updated_at": _now().isoformat(),
            },
            "revenue_by_month": [
                {"month": m, "total_minor": revenue_by_month[m]}
                for m in months
            ],
            "users_by_month": [
                {"month": m, "count": users_by_month[m]}
                for m in months
            ],
            "case_status": [
                {"status": k, "count": v}
                for k, v in case_status.items()
            ],
            "activity_by_day": [
                {
                    "date": d,
                    "consultations": consults_by_day[d],
                    "appointments": appts_by_day[d],
                }
                for d in days
            ],
            "top_lawyers": top_lawyers,
            "recent_audit_logs": recent_audit_logs,
        }
    except Exception:
        return _empty()


def _empty():
    return {
        "kpis": {},
        "revenue_by_month": [],
        "users_by_month": [],
        "case_status": [],
        "activity_by_day": [],
        "top_lawyers": [],
        "recent_audit_logs": [],
    }
