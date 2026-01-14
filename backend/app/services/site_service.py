"""
Site Service - Business logic for site management
"""
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid

from ..database import get_db
from ..models.site import (
    SiteCreate, SiteUpdate, SiteInDB, SiteResponse, 
    SiteDetailResponse, SiteStatus, BotStatus, BotConfig
)
from ..models.event import EventInDB, EventType
from ..utils.crypto import encrypt_value, decrypt_value

class SiteService:
    
    @staticmethod
    async def create_site(tenant_id: str, data: SiteCreate) -> SiteInDB:
        """Create new site for tenant"""
        db = get_db()
        
        # Check site limit
        tenant = await db.tenants.find_one({"id": tenant_id})
        if not tenant:
            raise ValueError("Tenant not found")
        
        max_sites = tenant.get("settings", {}).get("max_sites", 10)
        current_sites = await db.sites.count_documents({
            "tenant_id": tenant_id, 
            "status": {"$ne": "deleted"}
        })
        
        if current_sites >= max_sites:
            raise ValueError(f"Site limit reached ({max_sites})")
        
        # Encrypt sensitive data
        launcx_config = data.launcx_config.model_dump()
        launcx_config["api_key"] = encrypt_value(launcx_config["api_key"])
        launcx_config["callback_secret"] = encrypt_value(launcx_config["callback_secret"])
        
        site_id = str(uuid.uuid4())
        
        site = SiteInDB(
            id=site_id,
            tenant_id=tenant_id,
            name=data.name,
            domain=data.domain,
            domain_whitelist=data.domain_whitelist or [data.domain],
            path_whitelist=data.path_whitelist or ["/deposit"],
            launcx_config=launcx_config,
            panel_config=data.panel_config.model_dump(),
            bot_config=data.bot_config.model_dump() if data.bot_config else BotConfig().model_dump(),
            callback_path=f"/api/callback/{site_id}/webhook"
        )
        
        await db.sites.insert_one(site.model_dump())
        
        # Log event
        event = EventInDB(
            tenant_id=tenant_id,
            site_id=site_id,
            event_type=EventType.SITE_CREATED,
            payload={"name": site.name, "domain": site.domain}
        )
        await db.events.insert_one(event.model_dump())
        
        return site
    
    @staticmethod
    async def get_sites(tenant_id: str, include_deleted: bool = False) -> List[SiteResponse]:
        """Get all sites for tenant"""
        db = get_db()
        
        query = {"tenant_id": tenant_id}
        if not include_deleted:
            query["status"] = {"$ne": "deleted"}
        
        cursor = db.sites.find(query).sort("created_at", -1)
        sites = await cursor.to_list(100)
        
        return [SiteResponse(**site) for site in sites]
    
    @staticmethod
    async def get_site_by_id(site_id: str, tenant_id: Optional[str] = None) -> Optional[SiteInDB]:
        """Get site by ID"""
        db = get_db()
        
        query = {"id": site_id}
        if tenant_id:
            query["tenant_id"] = tenant_id
        
        doc = await db.sites.find_one(query)
        if doc:
            return SiteInDB(**doc)
        return None
    
    @staticmethod
    async def get_site_detail(site_id: str, tenant_id: str) -> Optional[SiteDetailResponse]:
        """Get site detail with decrypted config"""
        db = get_db()
        
        doc = await db.sites.find_one({"id": site_id, "tenant_id": tenant_id})
        if not doc:
            return None
        
        # Decrypt sensitive data for display
        if doc.get("launcx_config"):
            doc["launcx_config"]["api_key"] = decrypt_value(doc["launcx_config"]["api_key"])
            doc["launcx_config"]["callback_secret"] = decrypt_value(doc["launcx_config"]["callback_secret"])
        
        return SiteDetailResponse(**doc)
    
    @staticmethod
    async def update_site(site_id: str, tenant_id: str, data: SiteUpdate) -> Optional[SiteInDB]:
        """Update site configuration"""
        db = get_db()
        
        update_data = data.model_dump(exclude_unset=True)
        
        # Encrypt sensitive data if provided
        if "launcx_config" in update_data and update_data["launcx_config"]:
            if update_data["launcx_config"].get("api_key"):
                update_data["launcx_config"]["api_key"] = encrypt_value(
                    update_data["launcx_config"]["api_key"]
                )
            if update_data["launcx_config"].get("callback_secret"):
                update_data["launcx_config"]["callback_secret"] = encrypt_value(
                    update_data["launcx_config"]["callback_secret"]
                )
        
        update_data["updated_at"] = datetime.utcnow()
        
        result = await db.sites.find_one_and_update(
            {"id": site_id, "tenant_id": tenant_id},
            {"$set": update_data},
            return_document=True
        )
        
        if result:
            # Log event
            event = EventInDB(
                tenant_id=tenant_id,
                site_id=site_id,
                event_type=EventType.SITE_UPDATED,
                payload={"updated_fields": list(update_data.keys())}
            )
            await db.events.insert_one(event.model_dump())
            
            return SiteInDB(**result)
        return None
    
    @staticmethod
    async def delete_site(site_id: str, tenant_id: str) -> bool:
        """Soft delete site"""
        db = get_db()
        
        result = await db.sites.find_one_and_update(
            {"id": site_id, "tenant_id": tenant_id},
            {"$set": {"status": SiteStatus.DELETED, "updated_at": datetime.utcnow()}}
        )
        
        if result:
            event = EventInDB(
                tenant_id=tenant_id,
                site_id=site_id,
                event_type=EventType.SITE_DELETED,
                payload={}
            )
            await db.events.insert_one(event.model_dump())
            return True
        return False
    
    @staticmethod
    async def update_bot_status(site_id: str, status: BotStatus, error: Optional[str] = None):
        """Update bot status for site"""
        db = get_db()
        
        update = {
            "bot_status": status,
            "bot_last_activity": datetime.utcnow()
        }
        if error:
            update["bot_error"] = error
        
        await db.sites.update_one({"id": site_id}, {"$set": update})
    
    @staticmethod
    async def validate_origin(site_id: str, origin: str) -> bool:
        """Validate if origin is whitelisted for site"""
        db = get_db()
        
        site = await db.sites.find_one({"id": site_id, "status": SiteStatus.ACTIVE})
        if not site:
            return False
        
        whitelist = site.get("domain_whitelist", [])
        
        # Extract domain from origin
        from urllib.parse import urlparse
        parsed = urlparse(origin)
        domain = parsed.netloc or parsed.path
        
        # Check against whitelist
        for allowed in whitelist:
            if domain == allowed or domain.endswith(f".{allowed}"):
                return True
        
        return False
