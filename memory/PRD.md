# PRD: QRIS Auto-Approve SaaS Platform

## Product Overview
Platform SaaS/Whitelabel untuk auto-approve deposit QRIS dengan arsitektur multi-tenant.

## Target Users
- Operator situs yang membutuhkan integrasi QRIS otomatis
- Setiap tenant = 1 site/domain dengan konfigurasi independen

## Core Features
1. **Multi-Tenant Management**
   - Domain whitelist per tenant
   - API key & callback secret independen
   - Konfigurasi bot & provider terpisah

2. **Payment Orchestration**
   - State machine: CREATED → PENDING → PAID/FAILED/EXPIRED
   - Idempotency key untuk create payment
   - Event logging untuk audit trail

3. **Bot Auto-Approve**
   - Headless browser per tenant
   - Queue-based processing (tidak dari HTTP langsung)
   - Session management per tenant
   - Concurrency limit, retry + backoff

4. **Dashboard MVP**
   - Tenant login
   - CRUD site/domain
   - View orders & status
   - Bot status monitoring
   - Generate inject script

## Tech Stack
- Backend: FastAPI + Python
- Frontend: React + Tailwind
- Database: MongoDB
- Queue: Redis + Custom Job Queue
- Bot: Playwright (headless)

## Non-Functional Requirements
- No hardcoded secrets
- Idempotent callbacks
- Isolated browser sessions
- Production-ready architecture
