"""
Callback Router - Webhook receiver
"""
from fastapi import APIRouter, HTTPException, Header, Request
from typing import Optional, Dict, Any
from ..services.site_service import SiteService
from ..services.callback_service import CallbackService
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/callback", tags=["Callback"])

@router.post("/{site_id}/webhook")
async def receive_webhook(
    site_id: str,
    request: Request,
    x_callback_signature: Optional[str] = Header(None, alias="X-Callback-Signature")
):
    """
    Receive callback webhook from Launcx.
    Idempotent - safe to call multiple times.
    """
    # Get site
    site = await SiteService.get_site_by_id(site_id)
    if not site or site.status != "active":
        raise HTTPException(status_code=404, detail="Site not found")
    
    # Parse body
    try:
        payload = await request.json()
    except:
        payload = {}
    
    logger.info(f"Callback received for site {site_id}: {payload}")
    
    try:
        result = await CallbackService.process_callback(
            site=site,
            payload=payload,
            signature=x_callback_signature
        )
        
        return {
            "success": True,
            **result
        }
        
    except Exception as e:
        logger.error(f"Callback processing error: {e}")
        # Return 200 to prevent retries (we logged the error)
        return {
            "success": False,
            "error": str(e)
        }
