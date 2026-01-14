"""
Database Connection - MongoDB with Motor (async)
Investor Note: Async DB operations for high throughput
"""
import os
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING
from typing import Optional
import logging

logger = logging.getLogger(__name__)

class Database:
    client: Optional[AsyncIOMotorClient] = None
    db: Optional[AsyncIOMotorDatabase] = None

db_instance = Database()

async def connect_db():
    """Initialize database connection with indexes"""
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    db_name = os.environ.get("DB_NAME", "qris_saas")
    
    db_instance.client = AsyncIOMotorClient(mongo_url)
    db_instance.db = db_instance.client[db_name]
    
    # Create indexes for performance
    await create_indexes()
    
    logger.info(f"Connected to MongoDB: {db_name}")
    return db_instance.db

async def create_indexes():
    """Create database indexes for query optimization"""
    db = db_instance.db
    
    # Tenants indexes
    await db.tenants.create_index("email", unique=True)
    await db.tenants.create_index("api_key", unique=True)
    
    # Sites indexes
    await db.sites.create_index("tenant_id")
    await db.sites.create_index("domain")
    await db.sites.create_index([("tenant_id", ASCENDING), ("name", ASCENDING)])
    
    # Orders indexes (critical for performance)
    await db.orders.create_index([("site_id", ASCENDING), ("created_at", DESCENDING)])
    await db.orders.create_index([("tenant_id", ASCENDING), ("created_at", DESCENDING)])
    await db.orders.create_index([("idempotency_key", ASCENDING), ("site_id", ASCENDING)], unique=True, sparse=True)
    await db.orders.create_index("external_order_id")
    await db.orders.create_index([("status", ASCENDING), ("created_at", DESCENDING)])
    
    # Callbacks indexes
    await db.callbacks.create_index([("site_id", ASCENDING), ("callback_id", ASCENDING)], unique=True)
    await db.callbacks.create_index("order_id")
    
    # Events indexes (for audit trail)
    await db.events.create_index([("tenant_id", ASCENDING), ("created_at", DESCENDING)])
    await db.events.create_index([("order_id", ASCENDING), ("created_at", ASCENDING)])
    await db.events.create_index([("event_type", ASCENDING), ("created_at", DESCENDING)])
    
    # Bot jobs indexes
    await db.bot_jobs.create_index([("site_id", ASCENDING), ("status", ASCENDING)])
    await db.bot_jobs.create_index([("status", ASCENDING), ("created_at", ASCENDING)])
    
    logger.info("Database indexes created")

async def close_db():
    """Close database connection"""
    if db_instance.client:
        db_instance.client.close()
        logger.info("Database connection closed")

def get_db() -> AsyncIOMotorDatabase:
    """Get database instance"""
    return db_instance.db
