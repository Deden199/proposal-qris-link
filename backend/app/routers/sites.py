"""
Sites Router - Site management CRUD
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from typing import Optional
from ..models.tenant import TenantInDB
from ..models.site import SiteCreate, SiteUpdate, SiteResponse, SiteDetailResponse
from ..services.site_service import SiteService
from ..services.script_service import generate_inject_script
from ..middleware.dependencies import get_current_tenant
import os

router = APIRouter(prefix="/sites", tags=["Sites"])

@router.get("", response_model=dict)
async def list_sites(tenant: TenantInDB = Depends(get_current_tenant)):
    """List all sites for tenant"""
    sites = await SiteService.get_sites(tenant.id)
    return {
        "success": True,
        "data": [s.model_dump() for s in sites]
    }

@router.post("", response_model=dict)
async def create_site(
    data: SiteCreate,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Create new site"""
    try:
        site = await SiteService.create_site(tenant.id, data)
        
        # Get backend URL for script generation
        backend_url = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001")
        
        return {
            "success": True,
            "data": {
                "id": site.id,
                "name": site.name,
                "site_api_key": site.site_api_key,
                "callback_url": f"{backend_url}{site.callback_path}",
                "inject_script_url": f"{backend_url}/api/sites/{site.id}/inject.js"
            }
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/{site_id}", response_model=dict)
async def get_site(
    site_id: str,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Get site detail"""
    site = await SiteService.get_site_detail(site_id, tenant.id)
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    return {
        "success": True,
        "data": site.model_dump()
    }

@router.put("/{site_id}", response_model=dict)
async def update_site(
    site_id: str,
    data: SiteUpdate,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Update site configuration"""
    site = await SiteService.update_site(site_id, tenant.id, data)
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    return {
        "success": True,
        "data": {"id": site.id, "updated": True}
    }

@router.delete("/{site_id}", response_model=dict)
async def delete_site(
    site_id: str,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Delete site (soft delete)"""
    success = await SiteService.delete_site(site_id, tenant.id)
    if not success:
        raise HTTPException(status_code=404, detail="Site not found")
    
    return {
        "success": True,
        "data": {"deleted": True}
    }

@router.get("/{site_id}/inject.js")
async def get_inject_script(site_id: str):
    """Get generated inject script for site"""
    site = await SiteService.get_site_by_id(site_id)
    if not site or site.status != "active":
        raise HTTPException(status_code=404, detail="Site not found")
    
    backend_url = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001")
    script = generate_inject_script(site.id, site.site_api_key, backend_url)
    
    return Response(
        content=script,
        media_type="application/javascript",
        headers={
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*"
        }
    )

@router.get("/{site_id}/bot/status", response_model=dict)
async def get_bot_status(
    site_id: str,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Get bot status for site"""
    from ..database import get_db
    
    site = await SiteService.get_site_by_id(site_id, tenant.id)
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    db = get_db()
    
    # Get queue stats
    pending_jobs = await db.bot_jobs.count_documents({
        "site_id": site_id,
        "status": {"$in": ["queued", "processing", "retrying"]}
    })
    
    return {
        "success": True,
        "data": {
            "status": site.bot_status,
            "last_activity": site.bot_last_activity,
            "error": site.bot_error,
            "queue_length": pending_jobs,
            "config": site.bot_config.model_dump() if hasattr(site.bot_config, 'model_dump') else site.bot_config
        }
    }
