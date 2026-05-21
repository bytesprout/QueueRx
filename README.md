# QueueRx

Production-oriented foundation for an enterprise Hospital Queue, OPD, Pharmacy Token, and Digital Signage platform.

## Implemented foundation

- Modular TypeScript Express backend with strict tenant context enforcement
- JWT auth with refresh-token structure and route-level RBAC (13 roles)
- Queue token lifecycle engine with validated state transitions, priority ordering (EMERGENCY > URGENT > NORMAL), token number generation, hold/no-show handling, and counter assignment
- Patient management: UHID generation, QR check-in, appointment scheduling with status machine
- Pharmacy workflow: PENDING → PREPARING → READY → DISPENSED (linked to doctor-completed tokens)
- Analytics engine: wait times, throughput, queue stats, pharmacy metrics, wait estimation
- Realtime channels:
  - SSE endpoint for display clients (`/api/v1/display/queue-stream`)
  - Authenticated WebSocket with role channels and presence tracking (`/ws?token=<jwt>`)
- Signage CMS: media asset registration (MinIO), playlists, daypart schedules, display assignment
- Notification system: BullMQ-backed async delivery (SMS/email/WhatsApp/push stubs)
- Offline sync: state snapshot, idempotent reconcile for operation logs from disconnected branches
- Tenant management: full CRUD for tenants, hospitals, branches, users with scrypt password hashing
- Hospital management: department and counter CRUD
- OpenAPI baseline endpoint (`/api/v1/openapi.json`)
- PostgreSQL Prisma schema with all 20 entities including Counter, TokenState enums (NO_SHOW, ON_HOLD)
- Dockerized local stack (API + PostgreSQL + Redis + MinIO)
- GitHub Actions CI (lint → test → build → docker)
- Nginx reverse-proxy config with SSL, WebSocket upgrade, SSE buffering disabled
- Jest + Supertest tests — **69 tests, all passing**

## Quick start

```bash
cp .env.example .env
npm install
npm run build
npm test
npm run dev
```

## Deployment modes supported by architecture

- Cloud SaaS multi-tenant mode
- On-prem hospital mode with local services
- Hybrid mode (local-first with cloud synchronization workers)

## Current phase coverage

Phases 1–13 fully implemented:

| Phase | Description |
|---|---|
| 1 | Infrastructure and database foundation |
| 2 | Authentication and RBAC baseline |
| 3 | Tenant management API |
| 4 | Hospital management (departments, counters) |
| 5 | Patient & appointment system |
| 6 | Queue lifecycle (priority, hold, no-show, token numbers) |
| 7 | Realtime channels (SSE + authenticated WebSocket) |
| 8 | Pharmacy workflow |
| 9 | Analytics engine |
| 10 | Digital signage CMS |
| 11 | Notification workers (BullMQ) |
| 12 | Offline sync architecture |
| 13 | CI/CD pipeline and nginx config |

See [AGENT_README.md](./AGENT_README.md) for full architectural context, remaining phases, and conventions for future contributors.
