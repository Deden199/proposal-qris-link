"""
Site Model - Domain/site configuration per tenant
Investor Note: Each site has independent config, callbacks, and bot settings
"""
from pydantic import BaseModel, Field, HttpUrl
from typing import Optional, List
from datetime import datetime
from enum import Enum
import uuid
import secrets

class SiteStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    DELETED = "deleted"

class BotStatus(str, Enum):
    ONLINE = "online"
    OFFLINE = "offline"
    ERROR = "error"
    RELOGIN_REQUIRED = "relogin_required"

class LauncxConfig(BaseModel):
    api_key: str = ""  # Encrypted at rest
    callback_secret: str = ""  # Encrypted at rest
    environment: str = "production"  # staging or production
    base_url: str = "https://live.launcx.com/api/v1"

class PanelConfig(BaseModel):
    url: str = ""  # Panel URL for auto-approve
    username_selector: str = "table#dataTable tbody tr td:nth-child(2)"  # Default IDNS
    amount_selector: str = "table#dataTable tbody tr td:nth-child(4)"
    approve_selector: str = "span[onclick^='approve(']"

class BotConfig(BaseModel):
    enabled: bool = True
    concurrency_limit: int = 2
    retry_attempts: int = 6
    retry_delay_ms: int = 3000

class SiteBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    domain: str = Field(..., min_length=3)
    domain_whitelist: List[str] = []
    path_whitelist: List[str] = ["/deposit", "/topup"]

class SiteCreate(SiteBase):
    launcx_config: LauncxConfig
    panel_config: PanelConfig
    bot_config: Optional[BotConfig] = None

class SiteUpdate(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    domain_whitelist: Optional[List[str]] = None
    path_whitelist: Optional[List[str]] = None
    launcx_config: Optional[LauncxConfig] = None
    panel_config: Optional[PanelConfig] = None
    bot_config: Optional[BotConfig] = None
    status: Optional[SiteStatus] = None

class SiteInDB(SiteBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    tenant_id: str
    site_api_key: str = Field(default_factory=lambda: f"sk_{secrets.token_hex(24)}")
    launcx_config: LauncxConfig
    panel_config: PanelConfig
    bot_config: BotConfig = Field(default_factory=BotConfig)
    
    # Auto-generated callback URL
    callback_path: str = ""  # Set in service: /api/callback/{site_id}/webhook
    
    # Bot status
    bot_status: BotStatus = BotStatus.OFFLINE
    bot_last_activity: Optional[datetime] = None
    bot_error: Optional[str] = None
    
    # Stats
    total_orders: int = 0
    total_approved: int = 0
    total_failed: int = 0
    
    status: SiteStatus = SiteStatus.ACTIVE
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        use_enum_values = True

class SiteResponse(BaseModel):
    id: str
    tenant_id: str
    name: str
    domain: str
    domain_whitelist: List[str]
    path_whitelist: List[str]
    site_api_key: str
    callback_path: str
    bot_status: str
    bot_config: BotConfig
    status: str
    total_orders: int
    total_approved: int
    created_at: datetime
    
    # Don't expose sensitive config in list response
    class Config:
        from_attributes = True

class SiteDetailResponse(SiteResponse):
    launcx_config: LauncxConfig  # Shown only in detail view
    panel_config: PanelConfig
    bot_last_activity: Optional[datetime]
    bot_error: Optional[str]
