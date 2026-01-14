"""
Auth Router - Authentication endpoints
"""
from fastapi import APIRouter, HTTPException
from ..models.tenant import TenantCreate, TenantLogin, TokenResponse, TenantResponse
from ..services.tenant_service import TenantService

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=dict)
async def register(data: TenantCreate):
    """Register new tenant"""
    try:
        tenant = await TenantService.create_tenant(data)
        return {
            "success": True,
            "data": {
                "tenant_id": tenant.id,
                "email": tenant.email,
                "api_key": tenant.api_key
            }
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/login", response_model=dict)
async def login(data: TenantLogin):
    """Login tenant"""
    result = await TenantService.authenticate(data)
    
    if not result:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    return {
        "success": True,
        "data": result
    }
