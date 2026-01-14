# 📋 QRIS Auto-Approve SaaS Platform - Blueprint Summary

## 🎯 Executive Summary

Platform SaaS/Whitelabel untuk otomatisasi deposit QRIS dengan kemampuan multi-tenant yang dapat menangani banyak situs/domain secara bersamaan.

---

## 🏗️ System Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                        QRIS AUTO-APPROVE SAAS                         │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│   ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐          │
│   │ Site A  │    │ Site B  │    │ Site C  │    │ Site N  │          │
│   │ Tenant  │    │ Tenant  │    │ Tenant  │    │ Tenant  │          │
│   └────┬────┘    └────┬────┘    └────┬────┘    └────┬────┘          │
│        │              │              │              │                │
│        └──────────────┴──────────────┴──────────────┘                │
│                              │                                        │
│                              ▼                                        │
│                    ┌─────────────────┐                               │
│                    │   API GATEWAY   │                               │
│                    │   (FastAPI)     │                               │
│                    └────────┬────────┘                               │
│                             │                                        │
│        ┌────────────────────┼────────────────────┐                   │
│        ▼                    ▼                    ▼                   │
│  ┌───────────┐      ┌───────────┐      ┌───────────┐                │
│  │  Payment  │      │  Callback │      │    Bot    │                │
│  │Orchestrator│      │  Handler  │      │  Worker   │                │
│  └─────┬─────┘      └─────┬─────┘      └─────┬─────┘                │
│        │                  │                  │                       │
│        └──────────────────┼──────────────────┘                       │
│                           ▼                                          │
│                    ┌─────────────┐                                   │
│                    │   MongoDB   │                                   │
│                    │   + Redis   │                                   │
│                    └─────────────┘                                   │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Database Schema (6 Collections)

| Collection | Description |
|------------|-------------|
| **tenants** | User accounts dengan API key & settings |
| **sites** | Domain/site configuration per tenant |
| **orders** | Transaction records dengan state machine |
| **callbacks** | Incoming webhook logs (idempotent) |
| **events** | Audit trail / event sourcing |
| **bot_configs** | Bot settings per site |

---

## 🔄 Order State Machine

```
        CREATED
           │
           ▼ (Launcx API success)
        PENDING
           │
     ┌─────┼─────┐
     ▼     │     ▼
  FAILED   │   EXPIRED
           │
           ▼ (Callback received)
         PAID
           │
           ▼ (Bot approved)
       APPROVED
```

---

## 🔌 API Endpoints (Main)

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register tenant |
| POST | /api/auth/login | Login tenant |
| POST | /api/auth/refresh | Refresh token |

### Sites Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/sites | List sites |
| POST | /api/sites | Create site |
| GET | /api/sites/{id} | Get site detail |
| PUT | /api/sites/{id} | Update site |
| DELETE | /api/sites/{id} | Delete site |
| GET | /api/sites/{id}/inject.js | Get inject script |

### Payment Proxy (for inject script)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/proxy/{site_id}/payments | Create payment |
| GET | /api/proxy/{site_id}/payments/{order_id}/status | Get status |

### Callback
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/callback/{site_id}/webhook | Receive callback |

### Bot Management
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/sites/{id}/bot/status | Bot status |
| POST | /api/sites/{id}/bot/config | Update config |
| POST | /api/sites/{id}/bot/restart | Restart session |

---

## 🖥️ Dashboard Features (MVP)

1. **Login/Register** - Tenant authentication
2. **Dashboard** - Overview statistics
3. **Sites** - CRUD site management
4. **Orders** - Transaction list with filters
5. **Bot Status** - Monitor per site
6. **Script Generator** - Get inject code

---

## 🤖 Bot Worker Features

- ✅ Queue-based processing (tidak langsung dari HTTP)
- ✅ Headless Playwright browser
- ✅ Session per tenant (isolated)
- ✅ Concurrency limit per tenant
- ✅ Retry with exponential backoff
- ✅ Status monitoring (online/offline/relogin)

---

## 🔐 Security Features

| Feature | Implementation |
|---------|----------------|
| Authentication | JWT tokens |
| API Key Encryption | AES-256 at rest |
| Callback Verification | HMAC-SHA256 signature |
| Origin Validation | Whitelist per site |
| Rate Limiting | Redis-based |
| Tenant Isolation | Query filter + session separation |

---

## 📁 Project Structure

```
/app/
├── backend/
│   ├── app/
│   │   ├── models/      # Pydantic schemas
│   │   ├── services/    # Business logic
│   │   ├── routers/     # API endpoints
│   │   ├── queue/       # Job queue
│   │   ├── bot/         # Auto-approve bot
│   │   └── utils/       # Utilities
│   └── bot_sessions/    # Browser sessions
│
├── frontend/
│   └── src/
│       ├── api/         # API client
│       ├── components/  # Reusable UI
│       ├── pages/       # Page components
│       └── context/     # State management
│
└── docs/                # Documentation
```

---

## 📅 Development Roadmap

### MVP (2 Weeks)
- [x] Multi-tenant architecture
- [x] Sites CRUD
- [x] Payment proxy & callback
- [x] Queue-based bot
- [x] Basic dashboard
- [x] Inject script generator

### Phase 2
- [ ] Analytics & charts
- [ ] Real-time updates (WebSocket)
- [ ] Email notifications
- [ ] Multi-provider support

### Phase 3
- [ ] Admin super panel
- [ ] Billing & subscription
- [ ] Custom domain per tenant
- [ ] High availability

---

## ✅ Key Requirements Checklist

| Requirement | Status |
|-------------|--------|
| Multi-tenant by design | ✅ |
| Domain whitelist per tenant | ✅ |
| API key per tenant (encrypted) | ✅ |
| Callback URL per site | ✅ |
| Queue-based bot processing | ✅ |
| Idempotency handling | ✅ |
| State machine for orders | ✅ |
| Event logging | ✅ |
| Bot concurrency limit | ✅ |
| Retry with backoff | ✅ |
| Session isolation per tenant | ✅ |
| Origin validation | ✅ |
| No hardcoded secrets | ✅ |

---

## 📈 Performance Targets

| Metric | Target |
|--------|--------|
| Sites per tenant | Up to 10 |
| Orders per day per site | Up to 500 |
| Bot success rate | > 95% |
| API response time | < 200ms |
| Callback processing | < 5s |

---

*Document generated for proposal purposes*
