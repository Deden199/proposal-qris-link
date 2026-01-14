"""
Orders Router - Order management
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
from ..models.tenant import TenantInDB
from ..models.order import OrderResponse, OrderDetailResponse
from ..services.payment_service import PaymentOrchestrator
from ..services.event_service import EventService
from ..middleware.dependencies import get_current_tenant

router = APIRouter(prefix="/orders", tags=["Orders"])

@router.get("", response_model=dict)
async def list_orders(
    site_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """List orders with filters"""
    result = await PaymentOrchestrator.get_orders(
        tenant_id=tenant.id,
        site_id=site_id,
        status=status,
        page=page,
        limit=limit
    )
    
    return {
        "success": True,
        "data": {
            "items": [o.model_dump() for o in result["items"]],
            "pagination": result["pagination"]
        }
    }

@router.get("/{order_id}", response_model=dict)
async def get_order(
    order_id: str,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Get order detail"""
    order = await PaymentOrchestrator.get_order_detail(order_id, tenant.id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return {
        "success": True,
        "data": order.model_dump()
    }

@router.get("/{order_id}/events", response_model=dict)
async def get_order_events(
    order_id: str,
    tenant: TenantInDB = Depends(get_current_tenant)
):
    """Get order event timeline"""
    events = await EventService.get_order_timeline(order_id)
    
    return {
        "success": True,
        "data": [e.model_dump() for e in events]
    }
