"""
Bot Job Model - Queue-based bot processing
Investor Note: Queue ensures reliability and isolated processing
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
from enum import Enum
import uuid

class JobType(str, Enum):
    AUTO_APPROVE = "auto_approve"
    AUTO_REJECT = "auto_reject"

class JobStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    RETRYING = "retrying"

class BotJobPayload(BaseModel):
    username: str  # player_id from order
    amount: float
    order_reference: Optional[str] = None  # orderId
    site_id: str
    panel_url: str

class BotJobInDB(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    site_id: str
    tenant_id: str
    order_id: str
    
    job_type: JobType = JobType.AUTO_APPROVE
    payload: BotJobPayload
    
    # Queue status
    status: JobStatus = JobStatus.QUEUED
    priority: int = 0  # Higher = more priority
    
    # Execution tracking
    attempts: int = 0
    max_attempts: int = 6
    last_attempt_at: Optional[datetime] = None
    next_retry_at: Optional[datetime] = None
    
    # Results
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    
    class Config:
        use_enum_values = True

class BotJobResponse(BaseModel):
    id: str
    order_id: str
    status: str
    attempts: int
    error: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]
