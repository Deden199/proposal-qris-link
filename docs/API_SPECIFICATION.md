# API Specification - QRIS Auto-Approve SaaS

## Base URL
```
Production: https://api.yourdomain.com/api
Development: http://localhost:8001/api
```

## Authentication

### Tenant Authentication (JWT)
```
Header: Authorization: Bearer <jwt_token>
```

### Site API Key (for inject script)
```
Header: X-Site-API-Key: <site_api_key>
```

---

## 1. Auth Endpoints

### POST /api/auth/register
Register new tenant.

**Request:**
```json
{
  "email": "admin@example.com",
  "password": "securepassword123",
  "name": "My Company"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "tenant_id": "uuid",
    "email": "admin@example.com",
    "api_key": "tk_xxxxx"
  }
}
```

### POST /api/auth/login
Login tenant.

**Request:**
```json
{
  "email": "admin@example.com",
  "password": "securepassword123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "access_token": "jwt_token",
    "refresh_token": "refresh_token",
    "expires_in": 3600
  }
}
```

### POST /api/auth/refresh
Refresh access token.

---

## 2. Tenant Endpoints

### GET /api/tenant/profile
Get current tenant profile.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "admin@example.com",
    "name": "My Company",
    "api_key": "tk_xxxxx",
    "settings": {
      "max_sites": 10,
      "max_concurrent_bots": 5
    },
    "stats": {
      "total_sites": 3,
      "total_orders": 1250,
      "total_approved": 1180
    }
  }
}
```

---

## 3. Sites Endpoints

### GET /api/sites
List all sites for tenant.

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Site A",
      "domain": "sitea.com",
      "status": "active",
      "bot_status": "online",
      "stats": {
        "orders_today": 45,
        "approved_today": 42
      }
    }
  ]
}
```

### POST /api/sites
Create new site.

**Request:**
```json
{
  "name": "My Site",
  "domain": "mysite.com",
  "domain_whitelist": ["mysite.com", "www.mysite.com"],
  "path_whitelist": ["/deposit", "/topup"],
  "launcx_config": {
    "api_key": "lx_live_xxxxx",
    "callback_secret": "secret_xxxxx",
    "environment": "production"
  },
  "panel_config": {
    "url": "https://panel.mysite.com/deposit/pending"
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "My Site",
    "callback_url": "https://api.yourdomain.com/api/callback/uuid/webhook",
    "inject_script_url": "https://api.yourdomain.com/api/sites/uuid/inject.js"
  }
}
```

### GET /api/sites/{site_id}
Get site details.

### PUT /api/sites/{site_id}
Update site configuration.

### DELETE /api/sites/{site_id}
Delete site (soft delete).

### GET /api/sites/{site_id}/inject.js
Get generated inject script for site.

**Response (200, Content-Type: application/javascript):**
```javascript
// Auto-generated QRIS inject script for site: uuid
(function() {
  // ... tenant-aware script
})();
```

### POST /api/sites/{site_id}/regenerate-keys
Regenerate API keys for site.

---

## 4. Orders Endpoints

### GET /api/orders
List orders with filters.

**Query Params:**
- `site_id` - Filter by site
- `status` - Filter by status
- `from_date` - Start date
- `to_date` - End date
- `page` - Page number
- `limit` - Items per page

**Response (200):**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "site_name": "Site A",
        "player_id": "user123",
        "amount": 50000,
        "status": "APPROVED",
        "created_at": "2025-01-15T10:00:00Z",
        "approved_at": "2025-01-15T10:02:30Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "pages": 8
    }
  }
}
```

### GET /api/orders/{order_id}
Get order details with event log.

### GET /api/orders/{order_id}/events
Get order event history.

---

## 5. Payment Proxy Endpoints (untuk Inject Script)

### POST /api/proxy/{site_id}/payments
Create payment (called from inject script).

**Headers:**
```
X-Site-API-Key: site_api_key
X-Idempotency-Key: unique_key
Origin: https://alloweddomain.com
```

**Request:**
```json
{
  "price": 50000,
  "player_id": "user123",
  "flow": "embed"
}
```

**Response (201):**
```json
{
  "success": true,
  "result": {
    "order_id": "uuid",
    "external_order_id": "launcx_order_id",
    "qr_payload": "00020101...",
    "checkout_url": "https://...",
    "total_amount": 50000,
    "expires_at": "2025-01-15T10:30:00Z"
  }
}
```

### GET /api/proxy/{site_id}/payments/{order_id}/status
Get payment status (polling).

**Response (200):**
```json
{
  "success": true,
  "result": {
    "status": "PAID",
    "paid_at": "2025-01-15T10:05:00Z"
  }
}
```

---

## 6. Callback Endpoints

### POST /api/callback/{site_id}/webhook
Receive callback from Launcx.

**Headers:**
```
X-Callback-Signature: hmac_signature
```

**Request (from Launcx):**
```json
{
  "orderId": "launcx_order_id",
  "status": "PAID",
  "totalAmount": 50000,
  "paidAt": "2025-01-15T10:05:00Z"
}
```

**Response (200):**
```json
{
  "success": true
}
```

---

## 7. Bot Management Endpoints

### GET /api/sites/{site_id}/bot/status
Get bot status for site.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "status": "online",
    "session_status": "active",
    "last_activity": "2025-01-15T10:00:00Z",
    "queue_length": 3,
    "stats": {
      "processed_today": 45,
      "success_rate": 0.95
    }
  }
}
```

### POST /api/sites/{site_id}/bot/config
Update bot configuration.

**Request:**
```json
{
  "enabled": true,
  "concurrency_limit": 2,
  "retry_attempts": 3,
  "retry_delay_ms": 5000
}
```

### POST /api/sites/{site_id}/bot/restart
Restart bot session.

### GET /api/sites/{site_id}/bot/logs
Get recent bot activity logs.

---

## 8. Dashboard Statistics

### GET /api/stats/overview
Get tenant overview statistics.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "today": {
      "orders": 150,
      "approved": 142,
      "failed": 5,
      "pending": 3,
      "volume": 7500000
    },
    "week": {
      "orders": 1050,
      "approved": 998
    },
    "sites": [
      {
        "id": "uuid",
        "name": "Site A",
        "orders_today": 80,
        "bot_status": "online"
      }
    ]
  }
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "details": {
      "field": "email",
      "issue": "Invalid email format"
    }
  }
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid or expired token"
  }
}
```

### 403 Forbidden
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Origin not allowed for this site"
  }
}
```

### 409 Conflict (Idempotency)
```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_REQUEST",
    "message": "Order already exists with this idempotency key"
  },
  "data": {
    "existing_order_id": "uuid"
  }
}
```

### 429 Too Many Requests
```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests",
    "retry_after": 60
  }
}
```
