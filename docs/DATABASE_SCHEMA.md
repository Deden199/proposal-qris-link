# Database Schema - QRIS Auto-Approve SaaS

## Collections Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      DATABASE SCHEMA                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐       ┌─────────────┐       ┌─────────────┐    │
│  │   tenants   │───────│   sites     │───────│   orders    │    │
│  └─────────────┘       └─────────────┘       └─────────────┘    │
│        │                     │                     │             │
│        │                     │                     │             │
│        ▼                     ▼                     ▼             │
│  ┌─────────────┐       ┌─────────────┐       ┌─────────────┐    │
│  │ bot_configs │       │  callbacks  │       │   events    │    │
│  └─────────────┘       └─────────────┘       └─────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Collection Schemas

### 1. tenants
```javascript
{
  _id: UUID,
  email: String,              // Unique, for login
  password_hash: String,      // Bcrypt hashed
  name: String,               // Display name
  api_key: String,            // Generated, unique
  created_at: DateTime,
  updated_at: DateTime,
  status: Enum["active", "suspended", "deleted"],
  settings: {
    max_sites: Number,        // Limit sites per tenant
    max_concurrent_bots: Number
  }
}
```

### 2. sites
```javascript
{
  _id: UUID,
  tenant_id: UUID,            // FK to tenants
  name: String,               // Site display name
  domain: String,             // Primary domain
  domain_whitelist: [String], // Allowed origins
  path_whitelist: [String],   // Allowed paths (e.g., "/deposit")
  
  // Launcx Configuration
  launcx_config: {
    api_key: String,          // Encrypted
    callback_secret: String,  // Encrypted
    environment: Enum["staging", "production"],
    base_url: String
  },
  
  // Panel Configuration (for auto-approve)
  panel_config: {
    url: String,              // Panel URL
    login_required: Boolean,
    credentials_encrypted: String  // Encrypted username/password if needed
  },
  
  // Callback URL (unique per site)
  callback_url: String,       // Generated: /callback/{site_id}/webhook
  callback_path: String,      // Custom path if needed
  
  created_at: DateTime,
  updated_at: DateTime,
  status: Enum["active", "inactive", "deleted"]
}
```

### 3. orders
```javascript
{
  _id: UUID,
  site_id: UUID,              // FK to sites
  tenant_id: UUID,            // FK to tenants (denormalized)
  
  // Idempotency
  idempotency_key: String,    // Unique per site
  
  // Order Details
  external_order_id: String,  // From Launcx
  player_id: String,          // User identifier from client
  amount: Number,
  currency: String,           // Default: IDR
  
  // QR Data
  qr_payload: String,
  checkout_url: String,
  
  // State Machine
  status: Enum["CREATED", "PENDING", "PAID", "APPROVED", "FAILED", "EXPIRED"],
  status_history: [
    {
      status: String,
      timestamp: DateTime,
      reason: String
    }
  ],
  
  // Bot Processing
  bot_job_id: String,         // Queue job ID
  bot_status: Enum["pending", "processing", "completed", "failed"],
  bot_attempts: Number,
  bot_last_error: String,
  
  // Timestamps
  created_at: DateTime,
  updated_at: DateTime,
  paid_at: DateTime,
  approved_at: DateTime,
  expires_at: DateTime
}
```

### 4. callbacks
```javascript
{
  _id: UUID,
  site_id: UUID,
  order_id: UUID,
  
  // Raw callback data
  raw_payload: Object,
  signature: String,
  signature_valid: Boolean,
  
  // Idempotency
  callback_id: String,        // From provider or generated
  processed: Boolean,
  
  // Processing
  received_at: DateTime,
  processed_at: DateTime,
  processing_result: String
}
```

### 5. events (Event Sourcing / Audit Log)
```javascript
{
  _id: UUID,
  tenant_id: UUID,
  site_id: UUID,
  order_id: UUID,             // Optional
  
  event_type: Enum[
    "ORDER_CREATED",
    "ORDER_PENDING",
    "ORDER_PAID",
    "ORDER_APPROVED",
    "ORDER_FAILED",
    "ORDER_EXPIRED",
    "CALLBACK_RECEIVED",
    "BOT_JOB_QUEUED",
    "BOT_JOB_STARTED",
    "BOT_JOB_COMPLETED",
    "BOT_JOB_FAILED"
  ],
  
  payload: Object,            // Event-specific data
  metadata: {
    ip_address: String,
    user_agent: String,
    source: String
  },
  
  created_at: DateTime
}
```

### 6. bot_configs
```javascript
{
  _id: UUID,
  site_id: UUID,              // FK to sites
  tenant_id: UUID,
  
  // Bot Settings
  enabled: Boolean,
  concurrency_limit: Number,  // Max concurrent jobs
  retry_attempts: Number,     // Max retries
  retry_delay_ms: Number,     // Backoff base delay
  
  // Session Management
  session_path: String,       // Path to browser profile
  session_status: Enum["active", "expired", "error"],
  last_activity: DateTime,
  
  // Status
  bot_status: Enum["online", "offline", "error", "relogin_required"],
  last_error: String,
  error_count: Number,
  
  // Statistics
  total_processed: Number,
  total_success: Number,
  total_failed: Number,
  
  created_at: DateTime,
  updated_at: DateTime
}
```

### 7. bot_jobs (Queue Jobs - Redis/MongoDB hybrid)
```javascript
{
  _id: UUID,
  site_id: UUID,
  order_id: UUID,
  
  job_type: Enum["auto_approve", "auto_reject"],
  
  // Job Data
  payload: {
    username: String,
    amount: Number,
    order_reference: String
  },
  
  // Queue Status
  status: Enum["queued", "processing", "completed", "failed", "retrying"],
  priority: Number,
  
  // Execution
  attempts: Number,
  max_attempts: Number,
  last_attempt_at: DateTime,
  next_retry_at: DateTime,
  
  // Results
  result: Object,
  error: String,
  
  created_at: DateTime,
  started_at: DateTime,
  completed_at: DateTime
}
```

## Indexes

```javascript
// tenants
db.tenants.createIndex({ email: 1 }, { unique: true })
db.tenants.createIndex({ api_key: 1 }, { unique: true })

// sites
db.sites.createIndex({ tenant_id: 1 })
db.sites.createIndex({ domain: 1 })
db.sites.createIndex({ callback_url: 1 }, { unique: true })

// orders
db.orders.createIndex({ site_id: 1, created_at: -1 })
db.orders.createIndex({ tenant_id: 1, created_at: -1 })
db.orders.createIndex({ idempotency_key: 1, site_id: 1 }, { unique: true })
db.orders.createIndex({ external_order_id: 1 })
db.orders.createIndex({ status: 1, created_at: -1 })
db.orders.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })  // TTL for cleanup

// callbacks
db.callbacks.createIndex({ site_id: 1, callback_id: 1 }, { unique: true })
db.callbacks.createIndex({ order_id: 1 })

// events
db.events.createIndex({ tenant_id: 1, created_at: -1 })
db.events.createIndex({ order_id: 1, created_at: 1 })
db.events.createIndex({ event_type: 1, created_at: -1 })

// bot_jobs
db.bot_jobs.createIndex({ site_id: 1, status: 1 })
db.bot_jobs.createIndex({ status: 1, next_retry_at: 1 })
```
