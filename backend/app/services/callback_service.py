"""
Callback Service - Webhook processing with idempotency
"""
from typing import Optional, Dict, Any
from datetime import datetime
import uuid

from ..database import get_db
from ..models.callback import CallbackInDB
from ..models.site import SiteInDB
from ..models.event import EventType
from ..utils.signature import verify_callback_signature
from ..utils.crypto import decrypt_value
from .event_service import EventService
from .payment_service import PaymentOrchestrator

class CallbackService:
    
    @staticmethod
    async def process_callback(
        site: SiteInDB,
        payload: Dict[str, Any],
        signature: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Process incoming callback with idempotency.
        Returns processing result.
        """
        db = get_db()
        
        # Extract callback ID (orderId from Launcx)
        callback_id = payload.get("orderId") or str(uuid.uuid4())
        
        # Check idempotency - already processed?
        existing = await db.callbacks.find_one({
            "site_id": site.id,
            "callback_id": callback_id
        })
        
        if existing and existing.get("processed"):
            # Already processed, return success (idempotent)
            await EventService.log_event(
                tenant_id=site.tenant_id,
                site_id=site.id,
                event_type=EventType.CALLBACK_DUPLICATE,
                payload={"callback_id": callback_id}
            )
            return {
                "success": True,
                "message": "Already processed",
                "duplicate": True
            }
        
        # Verify signature
        callback_secret = decrypt_value(site.launcx_config.get("callback_secret", ""))
        signature_valid = verify_callback_signature(payload, signature, callback_secret)
        
        # Create callback record
        callback = CallbackInDB(
            id=str(uuid.uuid4()),
            site_id=site.id,
            callback_id=callback_id,
            raw_payload=payload,
            signature=signature,
            signature_valid=signature_valid
        )
        
        # Use upsert for idempotency
        await db.callbacks.update_one(
            {"site_id": site.id, "callback_id": callback_id},
            {"$setOnInsert": callback.model_dump()},
            upsert=True
        )
        
        # Log received
        await EventService.log_event(
            tenant_id=site.tenant_id,
            site_id=site.id,
            event_type=EventType.CALLBACK_RECEIVED,
            payload={"callback_id": callback_id, "status": payload.get("status")}
        )
        
        # Verify signature (if required)
        if callback_secret and not signature_valid:
            await EventService.log_event(
                tenant_id=site.tenant_id,
                site_id=site.id,
                event_type=EventType.CALLBACK_INVALID,
                payload={"reason": "Invalid signature"}
            )
            return {
                "success": False,
                "message": "Invalid signature"
            }
        
        # Process the payment
        order_id = payload.get("orderId")
        status = payload.get("status", "")
        
        try:
            bot_queued = await PaymentOrchestrator.process_callback(
                site=site,
                order_id=order_id,
                status=status
            )
            
            # Mark as processed
            await db.callbacks.update_one(
                {"site_id": site.id, "callback_id": callback_id},
                {
                    "$set": {
                        "processed": True,
                        "processed_at": datetime.utcnow(),
                        "processing_result": "success",
                        "order_id": order_id
                    }
                }
            )
            
            await EventService.log_event(
                tenant_id=site.tenant_id,
                site_id=site.id,
                event_type=EventType.CALLBACK_VERIFIED,
                payload={"callback_id": callback_id, "bot_queued": bot_queued}
            )
            
            return {
                "success": True,
                "bot_queued": bot_queued
            }
            
        except Exception as e:
            await db.callbacks.update_one(
                {"site_id": site.id, "callback_id": callback_id},
                {
                    "$set": {
                        "processed": True,
                        "processed_at": datetime.utcnow(),
                        "processing_result": f"error: {str(e)}"
                    }
                }
            )
            raise
