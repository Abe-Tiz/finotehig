"""Seed Upwork-style loyalty tiers."""

import os
from dotenv import load_dotenv
from datetime import datetime, timezone
from core.database import MongoDB, get_collection
from core.collections import Collections

load_dotenv()

# Note: I removed the hardcoded "max_score" from these lists. 
# It will be calculated dynamically below.

LAWYER_TIERS = [
    {
        "name": "Rising Talent",
        "target_role": "lawyer",
        "min_score": 0,
        "min_jobs": 0,
        "min_success_rate": 0.0,
        "search_boost": 0.0,
        "benefits": {"profile_badge": "Rising Talent", "support": "Standard"}
    },
    {
        "name": "Established",
        "target_role": "lawyer",
        "min_score": 1000,
        "min_jobs": 5,
        "min_success_rate": 80.0,
        "search_boost": 0.10,
        "benefits": {"profile_badge": "Established", "withdrawal_speed": "48 hours"}
    },
    {
        "name": "Top Rated",
        "target_role": "lawyer",
        "min_score": 5000,
        "min_jobs": 20,
        "min_success_rate": 90.0,
        "search_boost": 0.25,
        "benefits": {"profile_badge": "Top Rated", "visibility": "Featured"}
    },
    {
        "name": "Expert Vetted",
        "target_role": "lawyer",
        "min_score": 15000,
        "min_jobs": 50,
        "min_success_rate": 95.0,
        "search_boost": 0.50,
        "benefits": {"profile_badge": "Expert Vetted", "support": "Dedicated Manager"}
    }
]

CUSTOMER_TIERS = [
    {
        "name": "Standard Client",
        "target_role": "customer",
        "min_score": 0,
        "min_jobs": 0,
        "min_success_rate": 0.0,
        "search_boost": 0.0,
        "benefits": {"support": "Standard"}
    },
    {
        "name": "Valued Client",       # Added to match your screenshot!
        "target_role": "customer",
        "min_score": 501,
        "min_jobs": 1,
        "min_success_rate": 50.0,
        "search_boost": 0.0,
        "benefits": {"support": "Priority", "discount_on_consultations": "5%"}
    },
    {
        "name": "VIP Client",
        "target_role": "customer",
        "min_score": 2500,
        "min_jobs": 5,
        "min_success_rate": 95.0,
        "search_boost": 0.0,
        "benefits": {"support": "Dedicated", "discount_on_consultations": "15%"}
    }
]

def calculate_max_scores(tiers):
    """Dynamically sets max_score based on the next tier's min_score."""
    # Sort by min_score to ensure the sequence is correct
    sorted_tiers = sorted(tiers, key=lambda x: x["min_score"])
    
    for i, tier in enumerate(sorted_tiers):
        if i == len(sorted_tiers) - 1:
            # If it's the highest tier, set max to the placeholder 'infinity'
            tier["max_score"] = 999999
        else:
            # Max score is 1 point less than the next tier's starting score
            next_tier_min = sorted_tiers[i + 1]["min_score"]
            tier["max_score"] = next_tier_min - 1
            
    return sorted_tiers

def main():
    uri = os.getenv("MONGO_URI")
    db_name = os.getenv("MONGO_DB_NAME", "catchy_finote_hig")
    MongoDB.init(uri=uri, db_name=db_name)

    tiers_col = get_collection(Collections.LOYALTY_TIERS)
    now = datetime.now(timezone.utc)

    # Calculate the correct max_score for each role before seeding
    lawyer_tiers_ready = calculate_max_scores(LAWYER_TIERS)
    customer_tiers_ready = calculate_max_scores(CUSTOMER_TIERS)

    for tier in lawyer_tiers_ready + customer_tiers_ready:
        query = {"name": tier["name"], "target_role": tier["target_role"]}
        
        # Upsert the data
        update_data = {
            "$set": {**tier, "is_active": True, "updated_at": now}, 
            "$setOnInsert": {"created_at": now}
        }
        
        tiers_col.update_one(query, update_data, upsert=True)
        
        # Print the ranges to verify it worked
        print(f"✅ Seeded: {tier['target_role'].capitalize()} - {tier['name']} (Score: {tier['min_score']} to {tier['max_score']})")

if __name__ == "__main__":
    main()