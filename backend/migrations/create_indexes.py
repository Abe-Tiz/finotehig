# migration/create_indexes.py
import os
from dotenv import load_dotenv

# Load .env variables
load_dotenv()

# Import your existing database manager and index logic
from core.database import MongoDB, ensure_indexes

def main():
    uri = os.getenv("MONGO_URI")
    db_name = os.getenv("MONGO_DB_NAME", "catchy_finote_hig")

    if not uri:
        print("❌ MONGO_URI is not set in .env")
        return

    print(f"Connecting to MongoDB Atlas (db: {db_name})...")
    
    # Initialize the database connection (no eventlet here, so it works perfectly)
    MongoDB.init(uri=uri, db_name=db_name)
    
    print("Creating standard indexes (B-Tree, Unique, Geo, Text)...")
    try:
        ensure_indexes()
        print("✅ All standard indexes created successfully!")
    except Exception as e:
        print(f"❌ Failed to create indexes: {e}")

if __name__ == "__main__":
    main()