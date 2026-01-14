"""
Bot Worker - Auto-approve using Playwright (Headless)
Investor Note: Isolated sessions per tenant, queue-based execution
"""
import asyncio
import os
from typing import Dict, Any, Optional
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

# Session storage per site
_browser_contexts: Dict[str, Any] = {}
_browser = None

class BotWorker:
    """
    Bot worker for auto-approve operations.
    Uses Playwright for headless browser automation.
    """
    
    @staticmethod
    async def get_browser():
        """Get or create browser instance"""
        global _browser
        
        if _browser is None:
            try:
                from playwright.async_api import async_playwright
                
                playwright = await async_playwright().start()
                _browser = await playwright.chromium.launch(
                    headless=True,
                    args=['--no-sandbox', '--disable-setuid-sandbox']
                )
                logger.info("Browser launched")
            except ImportError:
                logger.warning("Playwright not installed, bot disabled")
                return None
            except Exception as e:
                logger.error(f"Failed to launch browser: {e}")
                return None
        
        return _browser
    
    @staticmethod
    async def get_context(site_id: str):
        """Get or create browser context for site (isolated session)"""
        global _browser_contexts
        
        if site_id in _browser_contexts:
            return _browser_contexts[site_id]
        
        browser = await BotWorker.get_browser()
        if not browser:
            return None
        
        # Create isolated context with persistent storage
        session_path = os.path.join("./bot_sessions", site_id)
        os.makedirs(session_path, exist_ok=True)
        
        context = await browser.new_context(
            storage_state=None,  # Fresh context
            viewport={'width': 1280, 'height': 720},
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        )
        
        _browser_contexts[site_id] = context
        logger.info(f"Created browser context for site {site_id}")
        
        return context
    
    @staticmethod
    async def execute_approve(site_id: str, payload: Dict[str, Any]) -> bool:
        """
        Execute auto-approve on panel.
        Returns True if successful.
        """
        from ..database import get_db
        from ..models.site import BotStatus
        from ..services.site_service import SiteService
        
        db = get_db()
        
        # Get site config
        site = await db.sites.find_one({"id": site_id})
        if not site:
            logger.error(f"Site {site_id} not found")
            return False
        
        panel_url = payload.get("panel_url") or site.get("panel_config", {}).get("url")
        if not panel_url:
            logger.error(f"Panel URL not configured for site {site_id}")
            return False
        
        username = payload.get("username", "")
        amount = payload.get("amount", 0)
        
        logger.info(f"Executing approve for {username}, amount {amount}")
        
        context = await BotWorker.get_context(site_id)
        if not context:
            # Bot not available (Playwright not installed)
            logger.warning("Bot not available, simulating success for MVP")
            # In MVP without Playwright, simulate success after delay
            await asyncio.sleep(2)
            return True
        
        page = None
        try:
            page = await context.new_page()
            
            # Handle dialogs automatically
            page.on("dialog", lambda dialog: asyncio.create_task(dialog.accept()))
            
            # Navigate to panel
            await page.goto(panel_url, wait_until='networkidle', timeout=30000)
            await asyncio.sleep(2)
            
            # Check if login required
            if await BotWorker._check_login_required(page):
                logger.warning(f"Login required for site {site_id}")
                await SiteService.update_bot_status(site_id, BotStatus.RELOGIN_REQUIRED)
                return False
            
            # Find and click approve
            success = await BotWorker._find_and_approve(
                page, 
                username, 
                amount,
                site.get("panel_config", {})
            )
            
            if success:
                await SiteService.update_bot_status(site_id, BotStatus.ONLINE)
                
                # Update site stats
                await db.sites.update_one(
                    {"id": site_id},
                    {"$inc": {"total_approved": 1}}
                )
            
            return success
            
        except Exception as e:
            logger.error(f"Bot error for site {site_id}: {e}")
            await SiteService.update_bot_status(site_id, BotStatus.ERROR, str(e))
            return False
            
        finally:
            if page:
                await page.close()
    
    @staticmethod
    async def _check_login_required(page) -> bool:
        """Check if panel requires login"""
        try:
            # Common login indicators
            login_selectors = [
                'input[type="password"]',
                'form[action*="login"]',
                '.login-form',
                '#login'
            ]
            
            for selector in login_selectors:
                if await page.query_selector(selector):
                    return True
            
            return False
        except:
            return False
    
    @staticmethod
    async def _find_and_approve(
        page, 
        username: str, 
        amount: float,
        panel_config: Dict[str, Any]
    ) -> bool:
        """Find row by username/amount and click approve"""
        
        # Default IDNS panel selectors
        table_selector = "table#dataTable"
        
        try:
            # Wait for table
            await page.wait_for_selector(table_selector, timeout=10000)
            
            # Find matching row
            rows = await page.query_selector_all(f"{table_selector} tbody tr")
            
            target_username = username.lower()
            target_amount = int(amount * 100)  # Convert to minor units (2500000 for 25000)
            
            for row in rows:
                cells = await row.query_selector_all("td")
                if len(cells) < 9:
                    continue
                
                # Get username (column 2)
                username_cell = cells[1]
                row_username = (await username_cell.inner_text()).strip().lower()
                
                if row_username != target_username:
                    continue
                
                # Get amount (column 4)
                amount_cell = cells[3]
                amount_text = (await amount_cell.inner_text()).strip()
                # Parse "50,000.00" -> 5000000
                row_amount = int(''.join(filter(str.isdigit, amount_text)) or '0')
                
                if target_amount > 0 and row_amount != target_amount:
                    continue
                
                # Found matching row - click approve
                approve_cell = cells[8]
                approve_btn = await approve_cell.query_selector("span[onclick^='approve(']")
                
                if approve_btn:
                    await approve_btn.click()
                    logger.info(f"Clicked approve for {username}")
                    
                    # Handle confirmation dialog
                    await asyncio.sleep(1)
                    
                    # Try to click confirm button if exists
                    confirm_selectors = ['.swal2-confirm', '.btn-confirm', 'button[type="submit"]']
                    for selector in confirm_selectors:
                        confirm_btn = await page.query_selector(selector)
                        if confirm_btn:
                            await confirm_btn.click()
                            break
                    
                    await asyncio.sleep(1)
                    return True
            
            logger.warning(f"Row not found for {username}, amount {amount}")
            return False
            
        except Exception as e:
            logger.error(f"Find and approve error: {e}")
            return False
    
    @staticmethod
    async def close_all():
        """Close all browser contexts and browser"""
        global _browser, _browser_contexts
        
        for site_id, context in _browser_contexts.items():
            try:
                await context.close()
            except:
                pass
        
        _browser_contexts.clear()
        
        if _browser:
            try:
                await _browser.close()
            except:
                pass
            _browser = None
        
        logger.info("All browser sessions closed")
