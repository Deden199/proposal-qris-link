"""
Job Queue - In-memory queue for bot jobs (MVP)
Investor Note: Can be upgraded to Redis/BullMQ for scale
"""
import asyncio
from typing import Optional, Dict, Any, List, Callable
from datetime import datetime, timedelta
from collections import deque
import logging

from ..database import get_db
from ..models.bot_job import BotJobInDB, JobStatus
from ..models.event import EventType
from ..services.event_service import EventService

logger = logging.getLogger(__name__)

class JobQueue:
    """Simple in-memory job queue with async processing"""
    
    def __init__(self):
        self._queue: deque = deque()
        self._processing: Dict[str, bool] = {}  # site_id -> is_processing
        self._concurrency: Dict[str, int] = {}  # site_id -> current_count
        self._max_concurrency: Dict[str, int] = {}  # site_id -> max_count
        self._running = False
        self._task: Optional[asyncio.Task] = None
    
    async def start(self):
        """Start the queue processor"""
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._process_loop())
        logger.info("Job queue started")
    
    async def stop(self):
        """Stop the queue processor"""
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        logger.info("Job queue stopped")
    
    async def _process_loop(self):
        """Main processing loop"""
        while self._running:
            try:
                # Get pending jobs from database
                await self._fetch_pending_jobs()
                
                # Process queue
                while self._queue and self._running:
                    job_data = self._queue.popleft()
                    site_id = job_data["site_id"]
                    
                    # Check concurrency
                    max_conc = self._max_concurrency.get(site_id, 2)
                    current = self._concurrency.get(site_id, 0)
                    
                    if current >= max_conc:
                        # Re-queue for later
                        self._queue.append(job_data)
                        await asyncio.sleep(1)
                        continue
                    
                    # Process job (non-blocking)
                    asyncio.create_task(self._process_job(job_data))
                
                # Wait before next fetch
                await asyncio.sleep(2)
                
            except Exception as e:
                logger.error(f"Queue error: {e}")
                await asyncio.sleep(5)
    
    async def _fetch_pending_jobs(self):
        """Fetch pending jobs from database"""
        db = get_db()
        if db is None:
            return
        
        # Get jobs that are queued or ready for retry
        now = datetime.utcnow()
        cursor = db.bot_jobs.find({
            "$or": [
                {"status": JobStatus.QUEUED},
                {
                    "status": JobStatus.RETRYING,
                    "next_retry_at": {"$lte": now}
                }
            ]
        }).sort("created_at", 1).limit(50)
        
        jobs = await cursor.to_list(50)
        
        for job in jobs:
            # Avoid duplicates
            if not any(j["id"] == job["id"] for j in self._queue):
                self._queue.append(job)
    
    async def _process_job(self, job_data: Dict[str, Any]):
        """Process a single job"""
        db = get_db()
        job_id = job_data["id"]
        site_id = job_data["site_id"]
        
        # Increment concurrency
        self._concurrency[site_id] = self._concurrency.get(site_id, 0) + 1
        
        try:
            # Mark as processing
            await db.bot_jobs.update_one(
                {"id": job_id},
                {
                    "$set": {
                        "status": JobStatus.PROCESSING,
                        "started_at": datetime.utcnow(),
                        "last_attempt_at": datetime.utcnow()
                    },
                    "$inc": {"attempts": 1}
                }
            )
            
            # Import here to avoid circular dependency
            from ..bot.auto_approve import BotWorker
            
            # Execute bot
            success = await BotWorker.execute_approve(
                site_id=site_id,
                payload=job_data["payload"]
            )
            
            if success:
                await self._mark_completed(job_data)
            else:
                await self._handle_failure(job_data, "Approval not found")
                
        except Exception as e:
            logger.error(f"Job {job_id} error: {e}")
            await self._handle_failure(job_data, str(e))
            
        finally:
            # Decrement concurrency
            self._concurrency[site_id] = max(0, self._concurrency.get(site_id, 1) - 1)
    
    async def _mark_completed(self, job_data: Dict[str, Any]):
        """Mark job as completed and update order"""
        db = get_db()
        job_id = job_data["id"]
        order_id = job_data["order_id"]
        
        await db.bot_jobs.update_one(
            {"id": job_id},
            {
                "$set": {
                    "status": JobStatus.COMPLETED,
                    "completed_at": datetime.utcnow()
                }
            }
        )
        
        # Update order to APPROVED
        await db.orders.update_one(
            {"id": order_id},
            {
                "$set": {
                    "status": "APPROVED",
                    "bot_status": "completed",
                    "approved_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow()
                },
                "$push": {
                    "status_history": {
                        "status": "APPROVED",
                        "timestamp": datetime.utcnow(),
                        "reason": "Bot approved successfully"
                    }
                }
            }
        )
        
        await EventService.log_event(
            tenant_id=job_data["tenant_id"],
            site_id=job_data["site_id"],
            order_id=order_id,
            event_type=EventType.BOT_JOB_COMPLETED,
            payload={"job_id": job_id}
        )
        
        logger.info(f"Job {job_id} completed successfully")
    
    async def _handle_failure(self, job_data: Dict[str, Any], error: str):
        """Handle job failure with retry logic"""
        db = get_db()
        job_id = job_data["id"]
        attempts = job_data.get("attempts", 0) + 1
        max_attempts = job_data.get("max_attempts", 6)
        
        if attempts < max_attempts:
            # Calculate backoff delay
            delay_seconds = min(3 * (2 ** (attempts - 1)), 60)  # Max 60s
            next_retry = datetime.utcnow() + timedelta(seconds=delay_seconds)
            
            await db.bot_jobs.update_one(
                {"id": job_id},
                {
                    "$set": {
                        "status": JobStatus.RETRYING,
                        "error": error,
                        "next_retry_at": next_retry
                    }
                }
            )
            
            await EventService.log_event(
                tenant_id=job_data["tenant_id"],
                site_id=job_data["site_id"],
                order_id=job_data["order_id"],
                event_type=EventType.BOT_JOB_RETRY,
                payload={"attempt": attempts, "next_retry": next_retry.isoformat()}
            )
            
            logger.info(f"Job {job_id} will retry in {delay_seconds}s")
            
        else:
            # Max retries reached
            await db.bot_jobs.update_one(
                {"id": job_id},
                {
                    "$set": {
                        "status": JobStatus.FAILED,
                        "error": error,
                        "completed_at": datetime.utcnow()
                    }
                }
            )
            
            # Update order to BOT_FAILED
            await db.orders.update_one(
                {"id": job_data["order_id"]},
                {
                    "$set": {
                        "status": "BOT_FAILED",
                        "bot_status": "failed",
                        "bot_last_error": error,
                        "updated_at": datetime.utcnow()
                    }
                }
            )
            
            await EventService.log_event(
                tenant_id=job_data["tenant_id"],
                site_id=job_data["site_id"],
                order_id=job_data["order_id"],
                event_type=EventType.BOT_JOB_FAILED,
                payload={"error": error, "attempts": attempts}
            )
            
            logger.error(f"Job {job_id} failed after {attempts} attempts")

# Global queue instance
job_queue = JobQueue()
