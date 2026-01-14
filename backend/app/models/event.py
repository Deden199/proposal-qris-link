"""
Event Model - Audit Trail / Event Sourcing
Investor Note: Complete audit trail for compliance and debugging
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
from enum import Enum
import uuid

class EventType(str, Enum):
    # Order events
    ORDER_CREATED = "ORDER_CREATED"
    ORDER_PENDING = "ORDER_PENDING"
    ORDER_PAID = "ORDER_PAID"
    ORDER_APPROVED = "ORDER_APPROVED"
    ORDER_FAILED = "ORDER_FAILED"
    ORDER_EXPIRED = "ORDER_EXPIRED"
    ORDER_BOT_FAILED = "ORDER_BOT_FAILED"
    
    # Callback events
    CALLBACK_RECEIVED = "CALLBACK_RECEIVED"
    CALLBACK_VERIFIED = "CALLBACK_VERIFIED"
    CALLBACK_INVALID = "CALLBACK_INVALID"
    CALLBACK_DUPLICATE = "CALLBACK_DUPLICATE"
    
    # Bot events
    BOT_JOB_QUEUED = "BOT_JOB_QUEUED"
    BOT_JOB_STARTED = "BOT_JOB_STARTED"
    BOT_JOB_COMPLETED = "BOT_JOB_COMPLETED"
    BOT_JOB_FAILED = "BOT_JOB_FAILED"
    BOT_JOB_RETRY = "BOT_JOB_RETRY"
    BOT_SESSION_ERROR = "BOT_SESSION_ERROR"
    
    # Site events
    SITE_CREATED = "SITE_CREATED"
    SITE_UPDATED = "SITE_UPDATED"
    SITE_DELETED = "SITE_DELETED"
    
    # Tenant events
    TENANT_REGISTERED = "TENANT_REGISTERED"
    TENANT_LOGIN = "TENANT_LOGIN"

class EventMetadata(BaseModel):
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    source: str = "api"  # api, callback, bot, system

class EventInDB(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    tenant_id: str
    site_id: Optional[str] = None
    order_id: Optional[str] = None
    
    event_type: EventType
    payload: Dict[str, Any] = {}
    metadata: EventMetadata = Field(default_factory=EventMetadata)
    
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        use_enum_values = True

class EventResponse(BaseModel):
    id: str
    event_type: str
    payload: Dict[str, Any]
    created_at: datetime

class EventListResponse(BaseModel):
    items: list[EventResponse]
    total: int
    page: int
    limit: int
