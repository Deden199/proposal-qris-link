"""
Tenant Router - Tenant profile endpoints
"""
from fastapi import APIRouter, Depends
from ..models.tenant import TenantInDB, TenantResponse, TenantStats
from ..services.tenant_service import TenantService
from ..middleware.dependencies import get_current_tenant

router = APIRouter(prefix="/tenant", tags=["Tenant"])

@router.get("/profile", response_model=dict)
async def get_profile(tenant: TenantInDB = Depends(get_current_tenant)):
    """Get current tenant profile with stats"""
    stats = await TenantService.get_tenant_stats(tenant.id)
    
    return {
        "success": True,
        "data": {
            "id": tenant.id,
            "email": tenant.email,
            "name": tenant.name,
            "api_key": tenant.api_key,
            "settings": tenant.settings.model_dump() if tenant.settings else {},
            "stats": stats.model_dump(),
            "created_at": tenant.created_at
        }
    }
