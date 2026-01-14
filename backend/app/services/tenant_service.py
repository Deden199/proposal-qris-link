"""
Tenant Service - Business logic for tenant management
"""
from typing import Optional, Dict, Any
from datetime import datetime
import uuid

from ..database import get_db
from ..models.tenant import (
    TenantCreate, TenantInDB, TenantResponse, 
    TenantLogin, TenantStats, TenantStatus
)
from ..models.event import EventInDB, EventType
from ..utils.auth import hash_password, verify_password, create_access_token, JWT_EXPIRE_MINUTES

class TenantService:
    
    @staticmethod
    async def create_tenant(data: TenantCreate) -> TenantInDB:
        """Register new tenant"""
        db = get_db()
        
        # Check if email exists
        existing = await db.tenants.find_one({"email": data.email})
        if existing:
            raise ValueError("Email already registered")
        
        # Create tenant
        tenant = TenantInDB(
            id=str(uuid.uuid4()),
            email=data.email,
            name=data.name,
            password_hash=hash_password(data.password),
            api_key=f"tk_{uuid.uuid4().hex}"
        )
        
        await db.tenants.insert_one(tenant.model_dump())
        
        # Log event
        event = EventInDB(
            tenant_id=tenant.id,
            event_type=EventType.TENANT_REGISTERED,
            payload={"email": tenant.email}
        )
        await db.events.insert_one(event.model_dump())
        
        return tenant
    
    @staticmethod
    async def authenticate(data: TenantLogin) -> Optional[Dict[str, Any]]:
        """Authenticate tenant and return tokens"""
        db = get_db()
        
        tenant_doc = await db.tenants.find_one({"email": data.email})
        if not tenant_doc:
            return None
        
        if not verify_password(data.password, tenant_doc["password_hash"]):
            return None
        
        if tenant_doc.get("status") != TenantStatus.ACTIVE:
            return None
        
        # Create access token
        access_token = create_access_token({"sub": tenant_doc["id"]})
        
        # Log event
        event = EventInDB(
            tenant_id=tenant_doc["id"],
            event_type=EventType.TENANT_LOGIN,
            payload={"email": tenant_doc["email"]}
        )
        await db.events.insert_one(event.model_dump())
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "expires_in": JWT_EXPIRE_MINUTES * 60,
            "tenant": TenantResponse(
                id=tenant_doc["id"],
                email=tenant_doc["email"],
                name=tenant_doc["name"],
                api_key=tenant_doc["api_key"],
                status=tenant_doc["status"],
                settings=tenant_doc.get("settings", {}),
                created_at=tenant_doc["created_at"]
            )
        }
    
    @staticmethod
    async def get_tenant_by_id(tenant_id: str) -> Optional[TenantInDB]:
        """Get tenant by ID"""
        db = get_db()
        doc = await db.tenants.find_one({"id": tenant_id})
        if doc:
            return TenantInDB(**doc)
        return None
    
    @staticmethod
    async def get_tenant_by_api_key(api_key: str) -> Optional[TenantInDB]:
        """Get tenant by API key"""
        db = get_db()
        doc = await db.tenants.find_one({"api_key": api_key})
        if doc:
            return TenantInDB(**doc)
        return None
    
    @staticmethod
    async def get_tenant_stats(tenant_id: str) -> TenantStats:
        """Get tenant statistics"""
        db = get_db()
        
        total_sites = await db.sites.count_documents({"tenant_id": tenant_id, "status": {"$ne": "deleted"}})
        total_orders = await db.orders.count_documents({"tenant_id": tenant_id})
        total_approved = await db.orders.count_documents({"tenant_id": tenant_id, "status": "APPROVED"})
        total_failed = await db.orders.count_documents({"tenant_id": tenant_id, "status": {"$in": ["FAILED", "BOT_FAILED"]}})
        
        # Calculate revenue
        pipeline = [
            {"$match": {"tenant_id": tenant_id, "status": "APPROVED"}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
        ]
        result = await db.orders.aggregate(pipeline).to_list(1)
        revenue = result[0]["total"] if result else 0
        
        return TenantStats(
            total_sites=total_sites,
            total_orders=total_orders,
            total_approved=total_approved,
            total_failed=total_failed,
            revenue_total=revenue
        )
