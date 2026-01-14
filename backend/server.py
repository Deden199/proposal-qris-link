"""
QRIS Auto-Approve SaaS Platform
================================
Multi-tenant payment automation platform

Investor-Ready Architecture:
- Multi-tenant by design (not bolted on)
- Queue-based bot processing (scalable)
- State machine for orders (auditable)
- Event sourcing (compliant)

Author: QRIS SaaS Team
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import os
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Import database
from app.database import connect_db, close_db

# Import routers
from app.routers import auth, tenant, sites, proxy, callback, orders, stats

# Import queue
from app.queue.job_queue import job_queue

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifecycle management"""
    # Startup
    logger.info("Starting QRIS SaaS Platform...")
    
    # Connect to database
    await connect_db()
    logger.info("Database connected")
    
    # Start job queue processor
    await job_queue.start()
    logger.info("Job queue started")
    
    yield
    
    # Shutdown
    logger.info("Shutting down...")
    
    # Stop job queue
    await job_queue.stop()
    
    # Close bot browsers
    from app.bot.auto_approve import BotWorker
    await BotWorker.close_all()
    
    # Close database
    await close_db()
    logger.info("Shutdown complete")

# Create FastAPI app
app = FastAPI(
    title="QRIS Auto-Approve SaaS",
    description="""
    ## Multi-Tenant QRIS Payment Automation Platform
    
    ### Features:
    - **Multi-Site Management**: Handle multiple domains per tenant
    - **Automatic QRIS Processing**: Launcx integration with auto-approve
    - **Queue-Based Bot**: Reliable, scalable bot processing
    - **Complete Audit Trail**: Event sourcing for compliance
    
    ### Architecture:
    - FastAPI backend (async, high-performance)
    - MongoDB (scalable document store)
    - Queue-based processing (isolated per tenant)
    - Playwright bot (headless automation)
    """,
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
cors_origins = os.environ.get("CORS_ORIGINS", "*")
if cors_origins == "*":
    origins = ["*"]
else:
    origins = [origin.strip() for origin in cors_origins.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Error handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred"
            }
        }
    )

# Include routers
app.include_router(auth.router, prefix="/api")
app.include_router(tenant.router, prefix="/api")
app.include_router(sites.router, prefix="/api")
app.include_router(proxy.router, prefix="/api")
app.include_router(callback.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(stats.router, prefix="/api")

# Health check
@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "qris-saas",
        "version": "1.0.0"
    }

# Root redirect
@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": "QRIS Auto-Approve SaaS",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/api/health"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
