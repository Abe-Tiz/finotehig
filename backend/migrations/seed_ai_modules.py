"""
Seed AI Module Configurations (Phases 0-5).
Populates the `ai_module_configs` collection with global defaults and sample overrides.
"""

import os
from datetime import datetime, timezone
from bson import ObjectId
from dotenv import load_dotenv

load_dotenv()

from core.database import MongoDB, get_collection
from core.collections import Collections

# ==================================================================
# 1. THE MASTER REGISTRY (All 12 Modules)
# ==================================================================
AI_MODULES = {
    "ask": {
        "label": "Ask",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.ask",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 60, "max_top_k": 15,
            "default_top_k": 8, "min_similarity": 0.35, "include_public_corpus": True,
        }
    },
    "doc_analysis": {
        "label": "Analyze document",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.analyze",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 30, "analysis_depth": "full",
        }
    },
    "draft": {
        "label": "Draft",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.draft",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 40, "require_lawyer_review": True,
        }
    },
    "case_summary": {
        "label": "Case brief",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.analyze",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 20, "max_words": 500,
        }
    },
    "research": {
        "label": "Research law",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.read",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 100, "max_results": 10,
            "enabled_sources": ["proclamation", "regulation", "directive", "internet"],
        }
    },
    "contract_review": {
        "label": "Review contract",
        "allowed_roles": ["lawyer", "admin"],
        "required_permission": "ai.analyze",
        "default_config": {
            "model": "gemini-1.5-pro", "rate_limit_per_hour": 20, "allow_redline_generation": True,
        }
    },
    "consultation_summary": {
        "label": "Summarize consultation",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.read",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 30, "deliver_to_customer": True,
        }
    },
    "intake_screening": {
        "label": "Screen requests",
        "allowed_roles": ["lawyer", "admin"],
        "required_permission": "ai.verify",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 50, "auto_reject_below": 0,
        }
    },
    "doc_compare": {
        "label": "Compare versions",
        "allowed_roles": ["lawyer", "admin"],
        "required_permission": "ai.read",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 30, "diff_granularity": "clause",
        }
    },
    "deadline_prediction": {
        "label": "Predict timeline",
        "allowed_roles": ["lawyer", "admin"],
        "required_permission": "ai.analyze",
        "default_config": {
            "model": "gemini-1.5-pro", "rate_limit_per_hour": 20, "confidence_threshold": 0.55,
        }
    },
    "translation": {
        "label": "Translate",
        "allowed_roles": ["lawyer", "customer", "admin"],
        "required_permission": "ai.read",
        "default_config": {
            "model": "gemini-1.5-flash", "rate_limit_per_hour": 50, "language_pairs": [["en", "am"], ["am", "en"]],
        }
    },
    "case_strength": {
        "label": "Assess case strength",
        "allowed_roles": ["lawyer", "admin"],
        "required_permission": "ai.analyze",
        "default_config": {
            "model": "gemini-1.5-pro", "rate_limit_per_hour": 20, "include_opposition_analysis": True,
        }
    },
}

# ==================================================================
# 2. SAMPLE SCOPED OVERRIDES (To demonstrate how it works)
# ==================================================================
SCOPED_OVERRIDES = [
    # Role Override: Lawyers get higher limits for "Ask"
    {
        "module_key": "ask", "scope_type": "role", "scope_id": "lawyer",
        "enabled": True, "config": {"max_top_k": 20, "rate_limit_per_hour": 150}
    },
    # Role Override: Customers get strict, short answers for "Ask"
    {
        "module_key": "ask", "scope_type": "role", "scope_id": "customer",
        "enabled": True, "config": {"max_top_k": 5, "answer_style": "concise"}
    },
    # Role Override: Force review for customer drafts
    {
        "module_key": "draft", "scope_type": "role", "scope_id": "customer",
        "enabled": True, "config": {"require_lawyer_review": True}
    }
]


def main():
    uri = os.getenv("MONGO_URI")
    db_name = os.getenv("MONGO_DB_NAME", "catchy_finote_hig")

    if not uri:
        print("❌ MONGO_URI is not set in .env")
        return

    print(f"Connecting to MongoDB Atlas (db: {db_name})...")
    MongoDB.init(uri=uri, db_name=db_name)

    col = get_collection(Collections.AI_MODULE_CONFIGS)
    now = datetime.now(timezone.utc)
    
    inserted = 0
    skipped = 0

    # --------------------------------------------------------------
    # SEED GLOBAL DEFAULTS
    # --------------------------------------------------------------
    print("\n🌍 Seeding GLOBAL Configs...")
    for key, spec in AI_MODULES.items():
        existing = col.find_one({"module_key": key, "scope_type": "global", "scope_id": None})
        
        if existing:
            skipped += 1
            continue
            
        col.insert_one({
            "module_key": key,
            "scope_type": "global",
            "scope_id": None,
            "enabled": True,
            "config": spec["default_config"],
            "created_at": now,
            "updated_at": now,
        })
        inserted += 1
        print(f"  ✅ Global: {key}")

    # --------------------------------------------------------------
    # SEED SCOPED OVERRIDES
    # --------------------------------------------------------------
    print("\n🎯 Seeding SCOPED Configs (Overrides)...")
    for override in SCOPED_OVERRIDES:
        existing = col.find_one({
            "module_key": override["module_key"],
            "scope_type": override["scope_type"],
            "scope_id": override["scope_id"]
        })
        
        if existing:
            skipped += 1
            continue
            
        col.insert_one({
            **override,
            "created_at": now,
            "updated_at": now,
        })
        inserted += 1
        print(f"  ✅ {override['scope_type'].capitalize()}: {override['module_key']} → {override['scope_id']}")

    # --------------------------------------------------------------
    # SUMMARY
    # --------------------------------------------------------------
    print("\n=========================================")
    print(f"🎉 AI Configs Seeded: +{inserted} new, {skipped} already existed.")
    print(f"   Total configs in DB: {col.count_documents({})}")
    print("=========================================")

if __name__ == "__main__":
    main()