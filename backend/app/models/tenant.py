"""
Tenant Model - Multi-tenant core entity
Investor Note: Each tenant is an independent business unit with isolated data
"""
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any
from datetime import datetime
from enum import Enum
import uuid

class TenantStatus(str, Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    DELETED = "deleted"

class TenantSettings(BaseModel):
    max_sites: int = 10
    max_concurrent_bots: int = 5

class TenantBase(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=100)

class TenantCreate(TenantBase):
    password: str = Field(..., min_length=8)

class TenantLogin(BaseModel):
    email: EmailStr
    password: str

class TenantInDB(TenantBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    password_hash: str
    api_key: str = Field(default_factory=lambda: f"tk_{uuid.uuid4().hex}")
    status: TenantStatus = TenantStatus.ACTIVE
    settings: TenantSettings = Field(default_factory=TenantSettings)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        use_enum_values = True

class TenantResponse(BaseModel):
    id: str
    email: str
    name: str
    api_key: str
    status: str
    settings: TenantSettings
    created_at: datetime
    
    class Config:
        from_attributes = True

class TenantStats(BaseModel):
    total_sites: int = 0
    total_orders: int = 0
    total_approved: int = 0
    total_failed: int = 0
    revenue_total: float = 0.0

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    tenant: TenantResponse
