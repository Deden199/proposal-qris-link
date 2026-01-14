# Project Structure - QRIS Auto-Approve SaaS

```
/app/
├── backend/
│   ├── server.py                    # FastAPI main entry point
│   ├── requirements.txt             # Python dependencies
│   ├── .env                         # Environment variables
│   │
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py                # Configuration management
│   │   ├── database.py              # MongoDB connection
│   │   │
│   │   ├── models/                  # Pydantic models & schemas
│   │   │   ├── __init__.py
│   │   │   ├── tenant.py            # Tenant model
│   │   │   ├── site.py              # Site model
│   │   │   ├── order.py             # Order model + state machine
│   │   │   ├── callback.py          # Callback model
│   │   │   ├── event.py             # Event log model
│   │   │   └── bot.py               # Bot config model
│   │   │
│   │   ├── services/                # Business logic
│   │   │   ├── __init__.py
│   │   │   ├── tenant_service.py    # Tenant CRUD & auth
│   │   │   ├── site_service.py      # Site management
│   │   │   ├── payment_service.py   # Payment orchestration
│   │   │   ├── callback_service.py  # Callback processing
│   │   │   ├── event_service.py     # Event logging
│   │   │   └── script_service.py    # Inject script generator
│   │   │
│   │   ├── routers/                 # API endpoints
│   │   │   ├── __init__.py
│   │   │   ├── auth.py              # Auth endpoints
│   │   │   ├── tenant.py            # Tenant endpoints
│   │   │   ├── sites.py             # Sites CRUD
│   │   │   ├── orders.py            # Orders endpoints
│   │   │   ├── proxy.py             # Payment proxy (for inject)
│   │   │   ├── callback.py          # Callback receiver
│   │   │   ├── bot.py               # Bot management
│   │   │   └── stats.py             # Statistics
│   │   │
│   │   ├── queue/                   # Queue system
│   │   │   ├── __init__.py
│   │   │   ├── redis_client.py      # Redis connection
│   │   │   ├── job_queue.py         # Job queue implementation
│   │   │   └── workers/
│   │   │       ├── __init__.py
│   │   │       └── bot_worker.py    # Bot worker processor
│   │   │
│   │   ├── bot/                     # Auto-approve bot
│   │   │   ├── __init__.py
│   │   │   ├── browser_manager.py   # Playwright browser pool
│   │   │   ├── session_manager.py   # Session per tenant
│   │   │   └── auto_approve.py      # Approve logic
│   │   │
│   │   ├── utils/                   # Utilities
│   │   │   ├── __init__.py
│   │   │   ├── auth.py              # JWT utilities
│   │   │   ├── crypto.py            # Encryption utilities
│   │   │   ├── signature.py         # HMAC signature verification
│   │   │   └── state_machine.py     # Order state machine
│   │   │
│   │   └── middleware/              # Custom middleware
│   │       ├── __init__.py
│   │       ├── tenant_context.py    # Tenant context injection
│   │       └── rate_limit.py        # Rate limiting
│   │
│   └── bot_sessions/                # Bot session storage (per tenant)
│       └── .gitkeep
│
├── frontend/
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env
│   │
│   ├── public/
│   │   ├── index.html
│   │   └── favicon.ico
│   │
│   └── src/
│       ├── index.js                 # Entry point
│       ├── index.css                # Global styles
│       ├── App.js                   # Main app component
│       ├── App.css
│       │
│       ├── api/                     # API client
│       │   ├── index.js             # Axios instance
│       │   ├── auth.js              # Auth API
│       │   ├── sites.js             # Sites API
│       │   ├── orders.js            # Orders API
│       │   └── stats.js             # Stats API
│       │
│       ├── components/              # Reusable components
│       │   ├── Layout.js            # Dashboard layout
│       │   ├── Sidebar.js           # Navigation sidebar
│       │   ├── Header.js            # Header with user info
│       │   ├── StatCard.js          # Statistics card
│       │   ├── DataTable.js         # Generic data table
│       │   ├── Modal.js             # Modal component
│       │   ├── StatusBadge.js       # Status indicator
│       │   └── CodeBlock.js         # Code display
│       │
│       ├── pages/                   # Page components
│       │   ├── Login.js             # Login page
│       │   ├── Register.js          # Registration page
│       │   ├── Dashboard.js         # Main dashboard
│       │   ├── Sites.js             # Sites list
│       │   ├── SiteDetail.js        # Site detail/edit
│       │   ├── SiteCreate.js        # Create new site
│       │   ├── Orders.js            # Orders list
│       │   ├── OrderDetail.js       # Order detail
│       │   └── Settings.js          # Tenant settings
│       │
│       ├── hooks/                   # Custom hooks
│       │   ├── useAuth.js           # Auth hook
│       │   └── useFetch.js          # Data fetching
│       │
│       └── context/                 # React context
│           └── AuthContext.js       # Auth state
│
├── docs/                            # Documentation
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   ├── PROJECT_STRUCTURE.md
│   ├── MVP_ROADMAP.md
│   └── flowcharts/
│       ├── order_flow.md
│       └── callback_flow.md
│
├── memory/
│   └── PRD.md                       # Product requirements
│
└── tests/                           # Test files
    ├── test_auth.py
    ├── test_sites.py
    └── test_orders.py
```

## Key Design Decisions

### 1. Separation of Concerns
- **Routers**: Handle HTTP requests only
- **Services**: Business logic
- **Models**: Data validation & schema
- **Queue/Workers**: Async processing

### 2. Multi-Tenant Isolation
- Every request has tenant context
- Database queries always filter by tenant_id
- Bot sessions stored in separate directories per tenant

### 3. Queue-Based Bot Processing
- Callbacks don't directly call bot
- Jobs queued in Redis
- Workers process with concurrency limits

### 4. Security
- API keys encrypted at rest
- JWT for dashboard auth
- HMAC signature verification for callbacks
- Origin validation for inject scripts
