"""
Event Service - Audit trail logging
"""
from typing import Optional, List, Dict, Any
from datetime import datetime

from ..database import get_db
from ..models.event import EventInDB, EventType, EventResponse, EventMetadata

class EventService:
    
    @staticmethod
    async def log_event(
        tenant_id: str,
        event_type: EventType,
        site_id: Optional[str] = None,
        order_id: Optional[str] = None,
        payload: Optional[Dict[str, Any]] = None,
        metadata: Optional[EventMetadata] = None
    ) -> EventInDB:
        """Log an event to audit trail"""
        db = get_db()
        
        event = EventInDB(
            tenant_id=tenant_id,
            site_id=site_id,
            order_id=order_id,
            event_type=event_type,
            payload=payload or {},
            metadata=metadata or EventMetadata()
        )
        
        await db.events.insert_one(event.model_dump())
        return event
    
    @staticmethod
    async def get_events(
        tenant_id: str,
        site_id: Optional[str] = None,
        order_id: Optional[str] = None,
        event_type: Optional[EventType] = None,
        limit: int = 50,
        page: int = 1
    ) -> Dict[str, Any]:
        """Get events with filters"""
        db = get_db()
        
        query = {"tenant_id": tenant_id}
        if site_id:
            query["site_id"] = site_id
        if order_id:
            query["order_id"] = order_id
        if event_type:
            query["event_type"] = event_type
        
        skip = (page - 1) * limit
        
        cursor = db.events.find(query).sort("created_at", -1).skip(skip).limit(limit)
        events = await cursor.to_list(limit)
        
        total = await db.events.count_documents(query)
        
        return {
            "items": [EventResponse(**e) for e in events],
            "total": total,
            "page": page,
            "limit": limit
        }
    
    @staticmethod
    async def get_order_timeline(order_id: str) -> List[EventResponse]:
        """Get all events for an order (timeline view)"""
        db = get_db()
        
        cursor = db.events.find({"order_id": order_id}).sort("created_at", 1)
        events = await cursor.to_list(100)
        
        return [EventResponse(**e) for e in events]
