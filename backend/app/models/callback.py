"""
Callback Model - Webhook handling with idempotency
Investor Note: Idempotent callbacks prevent duplicate processing
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime
import uuid

class CallbackInDB(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    site_id: str
    order_id: Optional[str] = None
    
    # Raw callback data
    raw_payload: Dict[str, Any] = {}
    signature: Optional[str] = None
    signature_valid: bool = False
    
    # Idempotency - prevent duplicate processing
    callback_id: str  # orderId from Launcx or generated
    processed: bool = False
    
    # Processing
    received_at: datetime = Field(default_factory=datetime.utcnow)
    processed_at: Optional[datetime] = None
    processing_result: Optional[str] = None
    
    class Config:
        use_enum_values = True

class CallbackResponse(BaseModel):
    success: bool = True
    message: Optional[str] = None
