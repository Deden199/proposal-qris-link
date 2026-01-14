# System Architecture - QRIS Auto-Approve SaaS

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              EXTERNAL LAYER                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────────────┐   │
│  │   Client     │    │   Launcx     │    │     Admin Panel              │   │
│  │   Website    │    │   Payment    │    │     (per tenant)             │   │
│  │   (inject)   │    │   Gateway    │    │                              │   │
│  └──────┬───────┘    └──────┬───────┘    └──────────────────────────────┘   │
│         │                   │                                                │
└─────────┼───────────────────┼────────────────────────────────────────────────┘
          │                   │
          ▼                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            API GATEWAY LAYER                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                         FastAPI Gateway                               │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │   │
│  │  │   Auth      │  │   Tenant    │  │   Payment   │  │  Callback   │  │   │
│  │  │   Router    │  │   Router    │  │   Router    │  │  Router     │  │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘  │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          SERVICE LAYER                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                 │
│  │    Tenant      │  │    Payment     │  │    Callback    │                 │
│  │    Config      │  │  Orchestrator  │  │    Handler     │                 │
│  │    Service     │  │    Service     │  │    Service     │                 │
│  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘                 │
│          │                   │                   │                          │
│          │                   ▼                   │                          │
│          │         ┌────────────────┐            │                          │
│          │         │   State        │            │                          │
│          │         │   Machine      │            │                          │
│          │         │   (Order)      │            │                          │
│          │         └────────────────┘            │                          │
│          │                   │                   │                          │
└──────────┼───────────────────┼───────────────────┼──────────────────────────┘
           │                   │                   │
           ▼                   ▼                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          QUEUE LAYER                                         │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                         Redis Queue                                   │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                   │   │
│  │  │  Payment    │  │   Bot       │  │   Event     │                   │   │
│  │  │  Queue      │  │   Queue     │  │   Queue     │                   │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘                   │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          WORKER LAYER                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                     Bot Worker Pool                                 │     │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │     │
│  │  │   Worker 1   │  │   Worker 2   │  │   Worker N   │              │     │
│  │  │  (Tenant A)  │  │  (Tenant B)  │  │  (Tenant X)  │              │     │
│  │  │  Playwright  │  │  Playwright  │  │  Playwright  │              │     │
│  │  └──────────────┘  └──────────────┘  └──────────────┘              │     │
│  └────────────────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          DATA LAYER                                          │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                 │
│  │    MongoDB     │  │     Redis      │  │   File Store   │                 │
│  │   (Primary)    │  │   (Cache/Q)    │  │ (Bot Sessions) │                 │
│  └────────────────┘  └────────────────┘  └────────────────┘                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Component Details

### 1. API Gateway Layer
- **Auth Router**: JWT-based tenant authentication
- **Tenant Router**: CRUD operations for tenant management
- **Payment Router**: Payment creation & status queries
- **Callback Router**: Webhook receiver from Launcx (idempotent)

### 2. Service Layer
- **Tenant Config Service**: Manage tenant configurations, API keys, domain whitelist
- **Payment Orchestrator**: Handle payment flow with state machine
- **Callback Handler**: Process & validate incoming webhooks
- **State Machine**: Order lifecycle management

### 3. Queue Layer (Redis-based)
- **Payment Queue**: Async payment processing
- **Bot Queue**: Auto-approve job queue (tenant-aware)
- **Event Queue**: Audit log & event sourcing

### 4. Worker Layer
- **Bot Worker Pool**: Isolated Playwright instances per tenant
- **Session Management**: Persistent browser sessions
- **Concurrency Control**: Rate limiting per tenant

### 5. Data Layer
- **MongoDB**: Primary database for tenants, orders, events
- **Redis**: Cache, queue backend, rate limiting
- **File Store**: Bot session data per tenant
