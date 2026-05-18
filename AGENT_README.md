# QueueRx — Agent Context File

> **Read this first before making any changes to this repository.**  
> This file describes what QueueRx is, what has been built, what still remains, and the architectural conventions every contributor (human or agent) must follow.

---

## What We Are Building

**QueueRx** is a production-grade, multi-tenant SaaS platform for hospital queue management, OPD (Out-Patient Department) flow, pharmacy token dispensing, and digital signage. It targets hospitals and healthcare networks that need:

- Multi-tenant isolation (a SaaS vendor can host many hospitals/chains)
- Role-based access control (13 clinical and administrative roles)
- Real-time patient queue updates for staff dashboards and public display screens
- Pharmacy workflow management linked to doctor consultations
- Digital signage content management (playlists, schedules, displays)
- Offline-first capability for branch networks with intermittent connectivity
- Notification delivery (SMS, email, WhatsApp, push) for patient engagement
- Full analytics on wait times, throughput, and queue health

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20, TypeScript 6 |
| Framework | Express 5 |
| ORM / Schema | Prisma 6 (PostgreSQL 16) |
| Real-time | Server-Sent Events (SSE) + WebSocket (`ws`) |
| Job queues | BullMQ 5 (Redis 7) |
| Auth | JWT (access 15 min + refresh 7 days) via `jsonwebtoken` |
| Validation | Zod 4 |
| Logging | Pino + pino-http |
| Testing | Jest 30 + ts-jest + Supertest |
| Containerisation | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## Repository Layout

```
QueueRx/
├── prisma/
│   └── schema.prisma          # Full data model (all 20 entities)
├── src/
│   ├── app.ts                 # Express app factory, all routers mounted
│   ├── server.ts              # HTTP server + WebSocket boot
│   ├── config/
│   │   └── env.ts             # Zod-validated env (PORT, JWT, DB, Redis, MinIO)
│   ├── core/
│   │   ├── auth/jwt.ts        # signAccessToken / signRefreshToken / verify*
│   │   ├── db/prisma.ts       # Lazy Prisma singleton (getPrismaClient)
│   │   ├── errors/app-error.ts # AppError, NotFoundError, BadRequestError, etc.
│   │   ├── logging/logger.ts  # Pino logger instance
│   │   ├── queue/
│   │   │   ├── token-lifecycle.ts  # TokenState machine + isValidTransition
│   │   │   └── token-number.ts     # Sequential token-number generator (A001…)
│   │   ├── rbac/
│   │   │   ├── permissions.ts      # 13-role permission matrix
│   │   │   └── authorize.ts        # authorize(permission) middleware factory
│   │   ├── realtime/ws.ts     # WebSocket server (JWT auth, role channels, presence)
│   │   └── tenant/tenant-context.ts # tenantContextMiddleware, TenantContext type
│   ├── modules/
│   │   ├── auth/              # Login + refresh token endpoints
│   │   ├── analytics/         # Wait-time, throughput, queue-stats, pharmacy stats
│   │   ├── display/           # SSE queue stream for signage clients
│   │   ├── hospital/          # Department + Counter CRUD
│   │   ├── notification/      # Notification record + BullMQ enqueue
│   │   ├── patient/           # Patient registration (UHID), appointments, QR check-in
│   │   ├── pharmacy/          # Pharmacy queue: PENDING→PREPARING→READY→DISPENSED
│   │   ├── queue/             # Token lifecycle, priority queuing, counter assignment
│   │   ├── signage/           # Media assets, playlists, schedules, displays
│   │   ├── sync/              # Offline snapshot + reconcile operation log
│   │   └── tenant/            # Tenant/Hospital/Branch/User CRUD
│   ├── docs/openapi.ts        # OpenAPI 3.1 document stub
│   └── workers/
│       └── notification.worker.ts  # Standalone BullMQ worker (npm run worker)
├── tests/                     # Jest test suite (69 tests, all passing)
├── nginx/nginx.conf           # Production reverse-proxy config (SSL, WS, SSE)
├── .github/workflows/ci.yml   # GitHub Actions: lint → test → build → docker
├── Dockerfile                 # Multi-stage Node 20 Alpine image
├── docker-compose.yml         # API + PostgreSQL + Redis + MinIO
└── .env.example               # All required environment variables
```

---

## Data Model (Prisma Entities)

All entities are multi-tenant with `tenantId + hospitalId + (branchId?)` on every row.

| Entity | Purpose |
|---|---|
| `Tenant` | SaaS tenant (hospital group / chain) |
| `Hospital` | Physical hospital within a tenant |
| `Branch` | Branch / campus of a hospital |
| `User` | Staff accounts (role + password hash) |
| `Department` | Clinical department |
| `Counter` | Service counter within department |
| `Patient` | Patient master record (UHID) |
| `Appointment` | Scheduled or walk-in appointment |
| `Queue` | Named queue within a hospital/branch |
| `Token` | Patient queue token (full state machine) |
| `PharmacyToken` | Pharmacy dispensing ticket |
| `Prescription` | Prescription record |
| `Display` | Signage display device |
| `Playlist` | Ordered list of media assets |
| `Schedule` | Daypart schedule linking playlist to time window |
| `MediaAsset` | Media file registered in MinIO |
| `Notification` | Outbound notification record |
| `AuditLog` | Immutable action log |
| `Subscription` | SaaS subscription plan record |
| `Invoice` | Billing invoice |

---

## Token State Machine

```
REGISTERED → WAITING → CALLED → ACTIVE → COMPLETED
                  ↑          ↓           ↓         ↓
                  └─── ON_HOLD           REFERRED  PHARMACY_QUEUE
                           ↑                ↓           ↓
                       ACTIVE/WAITING    WAITING   MEDICINE_READY
                                                        ↓
              WAITING ←── NO_SHOW                  COLLECTED

CALLED / WAITING → NO_SHOW → WAITING (re-call)
```

Priority ordering within WAITING: `EMERGENCY > URGENT > NORMAL`

---

## Implemented Phases (as of current session)

| Phase | Description | Status |
|---|---|---|
| 1 | Infrastructure & DB (Docker, Prisma schema, env) | ✅ Complete |
| 2 | Auth & RBAC (JWT, 13 roles, cross-tenant denial) | ✅ Complete |
| 3 | Tenant management API (Tenant/Hospital/Branch/User CRUD) | ✅ Complete |
| 4 | Hospital management (Department + Counter CRUD) | ✅ Complete |
| 5 | Patient & appointment (UHID, QR check-in, scheduling) | ✅ Complete |
| 6 | Queue engine (priority, token numbers, hold, no-show, counter assign) | ✅ Complete |
| 7 | Realtime channels (SSE + authenticated WebSocket, presence tracking) | ✅ Complete |
| 8 | Pharmacy workflow (PENDING→PREPARING→READY→DISPENSED) | ✅ Complete |
| 9 | Analytics engine (wait times, throughput, queue stats, estimates) | ✅ Complete |
| 10 | Signage CMS (media, playlists, daypart schedules, display assignment) | ✅ Complete |
| 11 | Notifications (BullMQ queue, SMS/email/WhatsApp/push stubs) | ✅ Complete |
| 12 | Offline sync (snapshot, reconcile, idempotent operation log) | ✅ Complete |
| 13 | CI/CD (GitHub Actions: lint/test/build/docker, nginx config) | ✅ Complete |

---

## What Still Needs to Be Built (Phases 14–20)

These are the next areas of work in priority order:

### Phase 14 — Prisma Migrations & Real Database Connectivity
- Run `prisma migrate dev` to generate migrations for the current schema
- Wire up `getPrismaClient()` in each service (currently all services use in-memory stores)
- Replace in-memory Maps with Prisma queries
- Add DB health check to `/health` endpoint
- Seed script for development data

### Phase 15 — Staff Management & Doctor Profiles
- Doctor profile model: specialisation, consultation fee, schedule
- Shift scheduling: which doctor is at which counter, which days/hours
- Room/counter assignment per doctor per shift
- Staff availability management (leave, on-call)
- Doctor-to-queue auto-routing

### Phase 16 — Wait-Time Prediction Engine
- Moving-average wait-time estimator per queue, per time-of-day
- Cold-start: use department average when no history
- Dynamic recalibration every N tokens
- Expose estimated wait in SSE stream and WebSocket events
- Per-patient ETA notification trigger

### Phase 17 — Complete Notification Delivery
- Wire real provider SDKs: Twilio (SMS/WhatsApp), SES/SendGrid (email), FCM (push)
- Notification template engine (Handlebars or similar)
- Retry with exponential backoff (BullMQ job options)
- Patient preference store (preferred channel, opt-out)
- Event-driven triggers: token called → notify patient; prescription ready → notify

### Phase 18 — Billing & SaaS Subscription Management
- Subscription plan definitions (Basic / Pro / Enterprise feature flags)
- Usage metering (tokens/month, displays connected, SMS sent)
- Invoice generation and PDF export
- Webhook for payment gateway integration (Stripe/Razorpay)
- Tenant feature-flag enforcement in middleware

### Phase 19 — Audit Logging & Compliance
- Automatic AuditLog write on every state-changing operation
- AuditLog read API with filtering (user, action, entity, date range)
- Data retention policies
- HIPAA/DISHA compliance notes in documentation

### Phase 20 — Frontend Applications
Seven separate panels, each a React SPA:
1. **Super Admin Panel** — tenant provisioning, platform metrics
2. **Tenant Admin Panel** — hospital/branch/user management, billing
3. **Reception Panel** — patient registration, appointment booking, token issuance
4. **Doctor Panel** — call next patient, complete/refer, prescription entry
5. **Pharmacist Panel** — pharmacy queue, dispense workflow
6. **Display Panel** — auto-cycling signage screen (SSE-driven)
7. **Patient Portal** — appointment booking, queue position, notifications

---

## Critical Architecture Conventions

### In-Memory Stores vs Prisma
All current service modules use **in-memory Maps** for their data stores. This was intentional to allow the full codebase to run and test without a live database. When Phase 14 wires up Prisma, the pattern to follow is:
1. Keep the service function signatures identical
2. Replace `Map` operations with `prisma.modelName.create/findMany/update/delete`
3. Add `deletedAt: null` filter on all queries (soft-delete convention)
4. Use transactions (`prisma.$transaction`) for multi-step operations

### Tenant Isolation
**Never** query without `tenantId`. Every service function takes `tenantId` as an explicit parameter. The `tenantContextMiddleware` populates `req.tenantContext` from headers; `authMiddleware` cross-checks the token's `tenantId` matches the header value.

### Error Handling
Use `AppError` subclasses (`NotFoundError`, `BadRequestError`, `ConflictError`, `ForbiddenError`) from `src/core/errors/app-error.ts`. Controllers call `handleAppError(error, res)` in catch blocks.

### Token States
**Do not add new states** to `TOKEN_STATES` without also updating `transitions` in `token-lifecycle.ts` and the `TokenState` Prisma enum in `schema.prisma`.

### RBAC Permissions
New permissions must be added to both `ROLES` in `permissions.ts` and assigned to the appropriate roles. The `authorize()` middleware checks `req.user.role` against the permission string. SUPER_ADMIN has wildcard `*` and bypasses all checks.

### Zod Version
This project uses **Zod 4**. The `z.record()` function requires two arguments in v4: `z.record(z.string(), z.unknown())`. Do **not** use the single-argument form.

### Tests
- Test files live in `tests/`
- Tests use **in-memory stores directly** — no database, no HTTP for service-level tests
- Each service exports a `clear*Store()` function for test teardown
- Token number counters are reset with `resetTokenCounters()` from `src/core/queue/token-number.ts`
- Run: `npm test` | Lint: `npm run lint` | Build: `npm run build`

### WebSocket Authentication
Clients authenticate the WebSocket connection via JWT query parameter:  
`ws://host/ws?token=<access_token>`

### Notification Worker
The notification worker is a **separate process**, not started by the main app:  
`node dist/workers/notification.worker.js`  
It connects to Redis via `REDIS_URL`. If Redis is unavailable, notifications are stored in the DB with `PENDING` status but not delivered until the worker starts.

---

## Environment Variables (all have defaults for development)

```env
NODE_ENV=development
PORT=3000
JWT_SECRET=change_me                         # min 8 chars
JWT_REFRESH_SECRET=change_me_refresh         # min 8 chars
CORS_ORIGINS=http://localhost:3000           # comma-separated
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/queuerx
REDIS_URL=redis://localhost:6379
MINIO_ENDPOINT=http://localhost:9000
MINIO_ACCESS_KEY=minio
MINIO_SECRET_KEY=minio123
MINIO_BUCKET=queuerx
```

---

## Quick Start

```bash
cp .env.example .env
npm install
npm run build
npm test          # 69 tests, all pass, no DB required
npm run dev       # hot-reload dev server
docker compose up # full stack: API + PostgreSQL + Redis + MinIO
```

---

## API Route Map

| Method | Path | Permission | Description |
|---|---|---|---|
| POST | `/api/v1/auth/login` | public | Issue JWT pair |
| POST | `/api/v1/auth/refresh` | public | Refresh access token |
| GET | `/api/v1/display/queue-stream` | public SSE | Tenant-filtered queue events |
| GET | `/ws?token=<jwt>` | authenticated WS | Staff realtime channel |
| POST | `/api/v1/admin/tenants` | `*` (SUPER_ADMIN) | Create tenant |
| GET | `/api/v1/admin/tenants` | `*` | List tenants |
| PATCH | `/api/v1/admin/tenants/:id` | `*` | Update tenant |
| DELETE | `/api/v1/admin/tenants/:id` | `*` | Soft-delete tenant |
| POST/GET | `/api/v1/hospitals` | `tenant:manage` | Hospital CRUD |
| POST/GET | `/api/v1/branches` | `branch:manage` | Branch CRUD |
| POST/GET | `/api/v1/users` | `user:manage` | User CRUD |
| POST/GET | `/api/v1/departments` | `branch:manage` | Department CRUD |
| POST/GET | `/api/v1/counters` | `branch:manage` | Counter CRUD |
| POST | `/api/v1/patients` | `patient:manage` | Register patient (UHID) |
| GET | `/api/v1/patients` | `patient:manage` | List/search patients |
| GET | `/api/v1/patients/uhid/:uhid` | `patient:manage` | Find by UHID |
| POST | `/api/v1/patients/check-in` | `patient:manage` | QR check-in → creates token |
| POST/GET | `/api/v1/appointments` | varies | Appointment scheduling |
| PATCH | `/api/v1/appointments/:id/status` | `queue:manage` | Update appointment status |
| POST | `/api/v1/queue/tokens` | `token:create` | Create queue token |
| GET | `/api/v1/queue/tokens` | `queue:read` | List tokens (filtered) |
| PATCH | `/api/v1/queue/tokens/:id/state` | `queue:manage` | Transition token state |
| PATCH | `/api/v1/queue/tokens/:id/counter` | `queue:manage` | Assign counter |
| POST | `/api/v1/pharmacy/tokens` | `pharmacy:prepare` | Create pharmacy ticket |
| GET | `/api/v1/pharmacy/tokens` | `queue:read` | List pharmacy queue |
| PATCH | `/api/v1/pharmacy/tokens/:id/status` | `pharmacy:prepare` | Progress pharmacy status |
| GET | `/api/v1/analytics/wait-times` | `queue:read` | Wait-time statistics |
| GET | `/api/v1/analytics/queue-stats` | `queue:read` | Real-time queue breakdown |
| GET | `/api/v1/analytics/throughput` | `queue:read` | Throughput over window |
| GET | `/api/v1/analytics/pharmacy-stats` | `queue:read` | Pharmacy metrics |
| GET | `/api/v1/analytics/estimate-wait` | `queue:read` | Predicted wait for next patient |
| POST/GET | `/api/v1/signage/media` | `display:manage` | Media asset registration |
| POST/GET | `/api/v1/signage/playlists` | varies | Playlist CRUD |
| POST/GET | `/api/v1/signage/schedules` | varies | Daypart schedule CRUD |
| GET | `/api/v1/signage/schedules/active` | `display:read` | Currently active schedule |
| POST/GET | `/api/v1/signage/displays` | varies | Display device CRUD |
| PATCH | `/api/v1/signage/displays/:id/assign` | `display:manage` | Assign playlist to display |
| POST | `/api/v1/signage/displays/:id/heartbeat` | `display:read` | Display keepalive |
| POST | `/api/v1/notifications/send` | `queue:manage` | Enqueue notification |
| GET | `/api/v1/notifications` | `queue:manage` | List notifications |
| GET | `/api/v1/sync/snapshot` | `queue:read` | Full queue state snapshot |
| POST | `/api/v1/sync/reconcile` | `queue:manage` | Apply offline operations |
| GET | `/api/v1/sync/pending` | `queue:read` | List pending sync ops |
| GET | `/health` | public | Liveness check |
| GET | `/api/v1/openapi.json` | public | OpenAPI spec |
