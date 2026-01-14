"""
Payment Orchestrator - Core payment flow with state machine
Investor Note: This is the heart of the transaction system
"""
from typing import Optional, Dict, Any, List
from datetime import datetime, timedelta
import uuid
import httpx

from ..database import get_db
from ..models.order import (
    OrderCreate, OrderInDB, OrderResponse, OrderDetailResponse,
    OrderStatus, BotJobStatus, StatusHistoryItem
)
from ..models.site import SiteInDB
from ..models.event import EventType
from ..models.bot_job import BotJobInDB, BotJobPayload, JobStatus
from ..utils.state_machine import transition_order, StateMachineError
from ..utils.crypto import decrypt_value
from .event_service import EventService

class PaymentOrchestrator:
    
    @staticmethod
    async def create_payment(
        site: SiteInDB,
        data: OrderCreate,
        idempotency_key: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Create payment order with Launcx.
        Handles idempotency and state transitions.
        """
        db = get_db()
        
        # Check idempotency
        if idempotency_key:
            existing = await db.orders.find_one({
                "site_id": site.id,
                "idempotency_key": idempotency_key
            })
            if existing:
                # Return existing order
                return {
                    "order_id": existing["id"],
                    "external_order_id": existing.get("external_order_id"),
                    "qr_payload": existing.get("qr_payload"),
                    "checkout_url": existing.get("checkout_url"),
                    "total_amount": existing["amount"],
                    "status": existing["status"],
                    "is_duplicate": True
                }
        
        # Create order in CREATED state
        order = OrderInDB(
            id=str(uuid.uuid4()),
            site_id=site.id,
            tenant_id=site.tenant_id,
            player_id=data.player_id,
            amount=data.price,
            idempotency_key=idempotency_key or str(uuid.uuid4()),
            status=OrderStatus.CREATED,
            status_history=[StatusHistoryItem(status=OrderStatus.CREATED, reason="Order initiated")],
            expires_at=datetime.utcnow() + timedelta(minutes=30)
        )
        
        await db.orders.insert_one(order.model_dump())
        
        # Log event
        await EventService.log_event(
            tenant_id=site.tenant_id,
            site_id=site.id,
            order_id=order.id,
            event_type=EventType.ORDER_CREATED,
            payload={"amount": data.price, "player_id": data.player_id}
        )
        
        # Call Launcx API
        try:
            launcx_response = await PaymentOrchestrator._call_launcx_api(
                site=site,
                price=data.price,
                player_id=data.player_id,
                flow=data.flow
            )
            
            # Transition to PENDING
            history_item = transition_order(
                OrderStatus.CREATED,
                OrderStatus.PENDING,
                reason="Launcx API success"
            )
            
            await db.orders.update_one(
                {"id": order.id},
                {
                    "$set": {
                        "status": OrderStatus.PENDING,
                        "external_order_id": launcx_response.get("orderId"),
                        "qr_payload": launcx_response.get("qrPayload"),
                        "checkout_url": launcx_response.get("checkoutUrl"),
                        "updated_at": datetime.utcnow()
                    },
                    "$push": {"status_history": history_item.model_dump()}
                }
            )
            
            await EventService.log_event(
                tenant_id=site.tenant_id,
                site_id=site.id,
                order_id=order.id,
                event_type=EventType.ORDER_PENDING,
                payload={"external_order_id": launcx_response.get("orderId")}
            )
            
            return {
                "order_id": order.id,
                "external_order_id": launcx_response.get("orderId"),
                "qr_payload": launcx_response.get("qrPayload"),
                "checkout_url": launcx_response.get("checkoutUrl"),
                "total_amount": launcx_response.get("totalAmount", data.price),
                "status": OrderStatus.PENDING,
                "expires_at": order.expires_at.isoformat() if order.expires_at else None
            }
            
        except Exception as e:
            # Transition to FAILED
            history_item = transition_order(
                OrderStatus.CREATED,
                OrderStatus.FAILED,
                reason=f"Launcx API error: {str(e)}"
            )
            
            await db.orders.update_one(
                {"id": order.id},
                {
                    "$set": {
                        "status": OrderStatus.FAILED,
                        "updated_at": datetime.utcnow()
                    },
                    "$push": {"status_history": history_item.model_dump()}
                }
            )
            
            await EventService.log_event(
                tenant_id=site.tenant_id,
                site_id=site.id,
                order_id=order.id,
                event_type=EventType.ORDER_FAILED,
                payload={"error": str(e)}
            )
            
            raise
    
    @staticmethod
    async def _call_launcx_api(
        site: SiteInDB,
        price: float,
        player_id: str,
        flow: str = "embed"
    ) -> Dict[str, Any]:
        """Call Launcx payment API"""
        # Decrypt API key
        api_key = decrypt_value(site.launcx_config.get("api_key", ""))
        base_url = site.launcx_config.get("base_url", "https://live.launcx.com/api/v1")
        
        if not api_key:
            raise ValueError("Launcx API key not configured")
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{base_url}/payments",
                json={
                    "price": int(price),
                    "playerId": player_id,
                    "flow": flow
                },
                headers={
                    "Content-Type": "application/json",
                    "x-api-key": api_key,
                    "x-timestamp": str(int(datetime.utcnow().timestamp() * 1000))
                }
            )
            
            if response.status_code not in [200, 201]:
                raise ValueError(f"Launcx API error: {response.status_code} - {response.text}")
            
            data = response.json()
            result = data.get("data") or data.get("result", {}).get("data") or data.get("result") or data
            
            return result
    
    @staticmethod
    async def get_order_status(order_id: str, site_id: str) -> Optional[Dict[str, Any]]:
        """Get order status for polling"""
        db = get_db()
        
        order = await db.orders.find_one({"id": order_id, "site_id": site_id})
        if not order:
            return None
        
        return {
            "status": order["status"],
            "paid_at": order.get("paid_at"),
            "approved_at": order.get("approved_at")
        }
    
    @staticmethod
    async def process_callback(
        site: SiteInDB,
        order_id: str,
        status: str
    ) -> bool:
        """
        Process payment callback and trigger bot job.
        Returns True if bot job was queued.
        """
        db = get_db()
        
        order = await db.orders.find_one({
            "site_id": site.id,
            "external_order_id": order_id
        })
        
        if not order:
            # Try by internal ID
            order = await db.orders.find_one({"id": order_id, "site_id": site.id})
        
        if not order:
            return False
        
        current_status = OrderStatus(order["status"])
        
        # Determine new status
        success_statuses = ["SUCCESS", "PAID", "SETTLED", "COMPLETED"]
        is_success = status.upper() in success_statuses
        
        if is_success:
            new_status = OrderStatus.PAID
        else:
            new_status = OrderStatus.FAILED
        
        # Transition state
        try:
            history_item = transition_order(
                current_status,
                new_status,
                reason=f"Callback status: {status}"
            )
        except StateMachineError:
            # Invalid transition (might already be processed)
            return False
        
        update_data = {
            "status": new_status,
            "updated_at": datetime.utcnow()
        }
        
        if is_success:
            update_data["paid_at"] = datetime.utcnow()
        
        await db.orders.update_one(
            {"id": order["id"]},
            {
                "$set": update_data,
                "$push": {"status_history": history_item.model_dump()}
            }
        )
        
        # Log event
        event_type = EventType.ORDER_PAID if is_success else EventType.ORDER_FAILED
        await EventService.log_event(
            tenant_id=site.tenant_id,
            site_id=site.id,
            order_id=order["id"],
            event_type=event_type,
            payload={"callback_status": status}
        )
        
        # Queue bot job if paid
        if is_success and site.bot_config.get("enabled", True):
            await PaymentOrchestrator._queue_bot_job(site, order)
            return True
        
        return False
    
    @staticmethod
    async def _queue_bot_job(site: SiteInDB, order: Dict[str, Any]):
        """Queue auto-approve bot job"""
        db = get_db()
        
        job = BotJobInDB(
            id=str(uuid.uuid4()),
            site_id=site.id,
            tenant_id=site.tenant_id,
            order_id=order["id"],
            payload=BotJobPayload(
                username=order["player_id"],
                amount=order["amount"],
                order_reference=order.get("external_order_id"),
                site_id=site.id,
                panel_url=site.panel_config.get("url", "")
            ),
            max_attempts=site.bot_config.get("retry_attempts", 6)
        )
        
        await db.bot_jobs.insert_one(job.model_dump())
        
        # Update order with job reference
        await db.orders.update_one(
            {"id": order["id"]},
            {"$set": {"bot_job_id": job.id, "bot_status": BotJobStatus.PENDING}}
        )
        
        await EventService.log_event(
            tenant_id=site.tenant_id,
            site_id=site.id,
            order_id=order["id"],
            event_type=EventType.BOT_JOB_QUEUED,
            payload={"job_id": job.id}
        )
    
    @staticmethod
    async def get_orders(
        tenant_id: str,
        site_id: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 50,
        page: int = 1
    ) -> Dict[str, Any]:
        """Get orders with filters and pagination"""
        db = get_db()
        
        query = {"tenant_id": tenant_id}
        if site_id:
            query["site_id"] = site_id
        if status:
            query["status"] = status
        
        skip = (page - 1) * limit
        
        cursor = db.orders.find(query).sort("created_at", -1).skip(skip).limit(limit)
        orders = await cursor.to_list(limit)
        
        total = await db.orders.count_documents(query)
        
        return {
            "items": [OrderResponse(**o) for o in orders],
            "pagination": {
                "page": page,
                "limit": limit,
                "total": total,
                "pages": (total + limit - 1) // limit
            }
        }
    
    @staticmethod
    async def get_order_detail(order_id: str, tenant_id: str) -> Optional[OrderDetailResponse]:
        """Get order detail with full history"""
        db = get_db()
        
        order = await db.orders.find_one({"id": order_id, "tenant_id": tenant_id})
        if not order:
            return None
        
        return OrderDetailResponse(**order)
