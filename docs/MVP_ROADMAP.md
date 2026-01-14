# MVP Roadmap - QRIS Auto-Approve SaaS

## Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      DEVELOPMENT PHASES                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────┐    ┌───────────────┐    ┌───────────────┐   │
│  │   MVP v1.0    │────│   Phase 2     │────│   Phase 3     │   │
│  │  Core System  │    │  Enhanced    │    │  Enterprise   │   │
│  └───────────────┘    └───────────────┘    └───────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## MVP v1.0 - Core System

### Target: Functional multi-tenant QRIS auto-approve platform

### Features

#### 1. Authentication & Tenant Management
- [x] Tenant registration
- [x] Tenant login (JWT)
- [x] Profile management
- [x] API key generation

#### 2. Site Management
- [x] Create/Read/Update/Delete sites
- [x] Domain whitelist configuration
- [x] Launcx API key configuration (encrypted)
- [x] Panel URL configuration
- [x] Unique callback URL per site

#### 3. Payment Processing
- [x] Payment proxy endpoint
- [x] Origin validation
- [x] Idempotency key support
- [x] State machine (CREATED → PENDING → PAID/FAILED/EXPIRED)
- [x] Order status polling

#### 4. Callback Handling
- [x] Webhook receiver per site
- [x] Signature verification
- [x] Idempotent processing
- [x] Event logging

#### 5. Bot Auto-Approve
- [x] Queue-based job processing
- [x] Playwright headless browser
- [x] Session per tenant
- [x] Retry with backoff
- [x] Concurrency limit

#### 6. Dashboard (Minimal)
- [x] Login/Register pages
- [x] Sites list & CRUD
- [x] Orders list with filters
- [x] Bot status display
- [x] Inject script generator

#### 7. Inject Script
- [x] Tenant-aware script
- [x] Origin validation
- [x] Path validation
- [x] Dynamic configuration

### MVP Deliverables
1. Working backend API
2. Functional dashboard
3. Inject script generator
4. Documentation

---

## Phase 2 - Enhanced Features

### Target: Production-ready with better UX & reliability

### Features

#### 1. Dashboard Enhancements
- [ ] Analytics charts (orders per day, success rate)
- [ ] Real-time order updates (WebSocket)
- [ ] Order detail with event timeline
- [ ] Export to CSV

#### 2. Bot Improvements
- [ ] Auto-detect login required
- [ ] Session health monitoring
- [ ] Manual session refresh UI
- [ ] Multiple panel type support

#### 3. Notifications
- [ ] Email notifications (failed orders)
- [ ] Webhook notifications to tenant
- [ ] Telegram bot integration

#### 4. Security
- [ ] Two-factor authentication
- [ ] IP whitelist for API
- [ ] Audit log viewer
- [ ] Rate limiting dashboard

#### 5. Multi-Provider
- [ ] Support multiple payment providers (not just Launcx)
- [ ] Provider configuration per site

---

## Phase 3 - Enterprise

### Target: Scale & advanced features

### Features

#### 1. Admin Super Panel
- [ ] Manage all tenants
- [ ] System-wide statistics
- [ ] Tenant suspension

#### 2. Billing & Subscription
- [ ] Usage-based billing
- [ ] Plan tiers
- [ ] Invoice generation

#### 3. White-label
- [ ] Custom domain per tenant
- [ ] Custom branding
- [ ] Tenant subdomain

#### 4. API Gateway
- [ ] API versioning
- [ ] SDK generation
- [ ] Developer portal

#### 5. High Availability
- [ ] Horizontal scaling
- [ ] Database replication
- [ ] Disaster recovery

---

## Implementation Priority (MVP)

### Week 1: Foundation
```
Day 1-2: Backend setup
  - FastAPI structure
  - MongoDB connection
  - Tenant & Site models
  - Auth (JWT)

Day 3-4: Core API
  - Sites CRUD
  - Orders model
  - Payment proxy
  - Callback handler

Day 5-7: Queue & Bot
  - Redis queue
  - Bot worker
  - Playwright integration
```

### Week 2: Frontend & Integration
```
Day 8-10: Dashboard
  - React setup
  - Login/Register
  - Sites management
  - Orders view

Day 11-12: Inject Script
  - Script generator
  - Origin validation
  - Testing

Day 13-14: Testing & Polish
  - End-to-end testing
  - Bug fixes
  - Documentation
```

---

## Success Metrics (MVP)

| Metric | Target |
|--------|--------|
| Sites per tenant | Up to 10 |
| Orders per day per site | Up to 500 |
| Bot success rate | > 95% |
| API response time | < 200ms |
| Callback processing | < 5s |

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Bot session expired | Auto-detect & notify tenant |
| High callback volume | Queue with rate limiting |
| Provider API changes | Abstraction layer |
| Database overload | Indexing & caching |
