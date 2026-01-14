"""
Order Model - Transaction with State Machine
Investor Note: Deterministic state transitions ensure audit compliance
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
import uuid

class OrderStatus(str, Enum):
    CREATED = "CREATED"      # Initial state
    PENDING = "PENDING"      # Launcx API called, waiting payment
    PAID = "PAID"            # Callback received, payment confirmed
    APPROVED = "APPROVED"    # Bot approved on panel
    FAILED = "FAILED"        # Payment failed
    EXPIRED = "EXPIRED"      # TTL exceeded
    BOT_FAILED = "BOT_FAILED"  # Bot couldn't approve

class BotJobStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    RETRYING = "retrying"

# Valid state transitions (State Machine)
VALID_TRANSITIONS = {
    OrderStatus.CREATED: [OrderStatus.PENDING, OrderStatus.FAILED],
    OrderStatus.PENDING: [OrderStatus.PAID, OrderStatus.FAILED, OrderStatus.EXPIRED],
    OrderStatus.PAID: [OrderStatus.APPROVED, OrderStatus.BOT_FAILED],
    OrderStatus.APPROVED: [],  # Terminal state
    OrderStatus.FAILED: [],    # Terminal state
    OrderStatus.EXPIRED: [],   # Terminal state
    OrderStatus.BOT_FAILED: [OrderStatus.APPROVED],  # Can retry
}

class StatusHistoryItem(BaseModel):
    status: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    reason: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class OrderCreate(BaseModel):
    price: float = Field(..., gt=0)
    player_id: str = Field(..., min_length=1)
    flow: str = "embed"  # embed or redirect
    idempotency_key: Optional[str] = None

class OrderInDB(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    site_id: str
    tenant_id: str
    
    # Idempotency
    idempotency_key: Optional[str] = None
    
    # Order details
    external_order_id: Optional[str] = None  # From Launcx
    player_id: str
    amount: float
    currency: str = "IDR"
    
    # QR Data
    qr_payload: Optional[str] = None
    checkout_url: Optional[str] = None
    
    # State Machine
    status: OrderStatus = OrderStatus.CREATED
    status_history: List[StatusHistoryItem] = []
    
    # Bot processing
    bot_job_id: Optional[str] = None
    bot_status: Optional[BotJobStatus] = None
    bot_attempts: int = 0
    bot_last_error: Optional[str] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    paid_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    
    class Config:
        use_enum_values = True

class OrderResponse(BaseModel):
    id: str
    site_id: str
    external_order_id: Optional[str]
    player_id: str
    amount: float
    currency: str
    status: str
    bot_status: Optional[str]
    created_at: datetime
    paid_at: Optional[datetime]
    approved_at: Optional[datetime]
    
class OrderDetailResponse(OrderResponse):
    qr_payload: Optional[str]
    checkout_url: Optional[str]
    status_history: List[StatusHistoryItem]
    bot_attempts: int
    bot_last_error: Optional[str]
    idempotency_key: Optional[str]

class PaymentCreateResponse(BaseModel):
    success: bool = True
    result: Dict[str, Any]  # order_id, qr_payload, checkout_url, etc.

class PaymentStatusResponse(BaseModel):
    success: bool = True
    result: Dict[str, Any]  # status, paid_at, etc.
