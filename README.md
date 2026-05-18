# QueueRx

Production-oriented foundation for an enterprise Hospital Queue, OPD, Pharmacy Token, and Digital Signage platform.

## Implemented foundation

- Modular TypeScript Express backend with strict tenant context enforcement
- JWT auth with refresh-token structure and route-level RBAC
- Queue token lifecycle engine with validated state transitions
- Realtime channels:
  - SSE endpoint for display clients (`/api/v1/display/queue-stream`)
  - WebSocket endpoint for dashboard panels (`/ws`)
- OpenAPI baseline endpoint (`/api/v1/openapi.json`)
- PostgreSQL Prisma schema with tenant/hospital/branch scoping, queue, pharmacy, display, media, subscription, and audit models
- Dockerized local stack (API + PostgreSQL + Redis + MinIO)
- Jest + Supertest tests for queue transitions and RBAC/tenant isolation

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

This repo now includes production-grade foundational implementation for:

- Phase 1: infrastructure and database foundation
- Phase 2: authentication and RBAC baseline
- Phase 6: queue lifecycle transition core
- Phase 7: realtime channel foundation
- Phase 10: digital signage queue stream APIs

It is structured for incremental expansion of remaining modules (appointments, pharmacy workflows, analytics, notifications, sync workers, and billing) without architectural rewrites.
