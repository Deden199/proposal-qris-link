"""
Stats Router - Dashboard statistics
"""
from fastapi import APIRouter, Depends
from datetime import datetime, timedelta
from ..models.tenant import TenantInDB
from ..services.tenant_service import TenantService
from ..database import get_db
from ..middleware.dependencies import get_current_tenant

router = APIRouter(prefix="/stats", tags=["Statistics"])

@router.get("/overview", response_model=dict)
async def get_overview(tenant: TenantInDB = Depends(get_current_tenant)):
    """Get tenant overview statistics"""
    db = get_db()
    tenant_id = tenant.id
    
    # Today's date range
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=7)
    
    # Today's stats
    today_orders = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": today_start}
    })
    
    today_approved = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": today_start},
        "status": "APPROVED"
    })
    
    today_failed = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": today_start},
        "status": {"$in": ["FAILED", "BOT_FAILED"]}
    })
    
    today_pending = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": today_start},
        "status": {"$in": ["PENDING", "PAID"]}
    })
    
    # Today's volume
    pipeline = [
        {
            "$match": {
                "tenant_id": tenant_id,
                "created_at": {"$gte": today_start},
                "status": "APPROVED"
            }
        },
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    volume_result = await db.orders.aggregate(pipeline).to_list(1)
    today_volume = volume_result[0]["total"] if volume_result else 0
    
    # Week stats
    week_orders = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": week_start}
    })
    
    week_approved = await db.orders.count_documents({
        "tenant_id": tenant_id,
        "created_at": {"$gte": week_start},
        "status": "APPROVED"
    })
    
    # Sites with bot status
    sites_cursor = db.sites.find({
        "tenant_id": tenant_id,
        "status": {"$ne": "deleted"}
    })
    sites = await sites_cursor.to_list(100)
    
    sites_summary = []
    for site in sites:
        site_orders_today = await db.orders.count_documents({
            "site_id": site["id"],
            "created_at": {"$gte": today_start}
        })
        
        sites_summary.append({
            "id": site["id"],
            "name": site["name"],
            "domain": site["domain"],
            "orders_today": site_orders_today,
            "bot_status": site.get("bot_status", "offline")
        })
    
    return {
        "success": True,
        "data": {
            "today": {
                "orders": today_orders,
                "approved": today_approved,
                "failed": today_failed,
                "pending": today_pending,
                "volume": today_volume
            },
            "week": {
                "orders": week_orders,
                "approved": week_approved
            },
            "sites": sites_summary
        }
    }
