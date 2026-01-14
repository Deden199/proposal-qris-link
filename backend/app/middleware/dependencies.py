"""
Dependency injection for FastAPI routes
"""
from fastapi import Depends, HTTPException, Header, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional

from ..database import get_db
from ..models.tenant import TenantInDB
from ..models.site import SiteInDB
from ..utils.auth import decode_token

security = HTTPBearer(auto_error=False)

async def get_current_tenant(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> TenantInDB:
    """Get current authenticated tenant from JWT token"""
    if not credentials:
        raise HTTPException(status_code=401, detail="Authentication required")
    
    token = credentials.credentials
    payload = decode_token(token)
    
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    
    tenant_id = payload.get("sub")
    if not tenant_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    
    db = get_db()
    tenant_doc = await db.tenants.find_one({"id": tenant_id})
    
    if not tenant_doc:
        raise HTTPException(status_code=401, detail="Tenant not found")
    
    if tenant_doc.get("status") != "active":
        raise HTTPException(status_code=403, detail="Tenant account is not active")
    
    return TenantInDB(**tenant_doc)

async def get_site_from_api_key(
    x_site_api_key: Optional[str] = Header(None, alias="X-Site-API-Key")
) -> SiteInDB:
    """Get site from API key (for inject script calls)"""
    if not x_site_api_key:
        raise HTTPException(status_code=401, detail="Site API key required")
    
    db = get_db()
    site_doc = await db.sites.find_one({"site_api_key": x_site_api_key, "status": "active"})
    
    if not site_doc:
        raise HTTPException(status_code=401, detail="Invalid site API key")
    
    return SiteInDB(**site_doc)

async def validate_origin(
    request: Request,
    site: SiteInDB = Depends(get_site_from_api_key)
) -> SiteInDB:
    """Validate request origin against site whitelist"""
    origin = request.headers.get("origin", "")
    
    # Skip validation in development
    if not origin or origin == "null":
        return site
    
    # Extract domain
    from urllib.parse import urlparse
    parsed = urlparse(origin)
    domain = parsed.netloc
    
    # Check whitelist
    whitelist = site.domain_whitelist or [site.domain]
    
    for allowed in whitelist:
        if domain == allowed or domain.endswith(f".{allowed}"):
            return site
    
    raise HTTPException(
        status_code=403, 
        detail=f"Origin {domain} not allowed for this site"
    )
