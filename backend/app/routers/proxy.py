"""
Payment Proxy Router - For inject script calls
"""
from fastapi import APIRouter, Depends, HTTPException, Header, Request
from typing import Optional
from ..models.site import SiteInDB
from ..models.order import OrderCreate, PaymentCreateResponse, PaymentStatusResponse
from ..services.payment_service import PaymentOrchestrator
from ..middleware.dependencies import get_site_from_api_key, validate_origin

router = APIRouter(prefix="/proxy", tags=["Payment Proxy"])

@router.post("/{site_id}/payments", response_model=dict)
async def create_payment(
    site_id: str,
    data: OrderCreate,
    request: Request,
    x_idempotency_key: Optional[str] = Header(None, alias="X-Idempotency-Key"),
    site: SiteInDB = Depends(validate_origin)
):
    """
    Create payment order via proxy.
    Called from inject script on client website.
    """
    if site.id != site_id:
        raise HTTPException(status_code=403, detail="Site ID mismatch")
    
    try:
        result = await PaymentOrchestrator.create_payment(
            site=site,
            data=data,
            idempotency_key=x_idempotency_key
        )
        
        return {
            "success": True,
            "result": result
        }
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment error: {str(e)}")

@router.get("/{site_id}/payments/{order_id}/status", response_model=dict)
async def get_payment_status(
    site_id: str,
    order_id: str,
    site: SiteInDB = Depends(get_site_from_api_key)
):
    """
    Get payment status for polling.
    Called from inject script.
    """
    if site.id != site_id:
        raise HTTPException(status_code=403, detail="Site ID mismatch")
    
    result = await PaymentOrchestrator.get_order_status(order_id, site_id)
    
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return {
        "success": True,
        "result": result
    }
