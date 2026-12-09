# Last Write

**Multi-Tenant Flash-Sale Transaction Engine, Distributed Idempotency Guard & Ownership-Guarded Agentic Copilot**

> **Live Demo:** [https://last-write.vercel.app](https://last-write.vercel.app)  
 
> **Tech Stack:** Node.js (TypeScript) • Express • PostgreSQL (Neon) • Prisma ORM • Redis 7 (Upstash) • BullMQ • Clerk Auth (JWT + RBAC) • Zod • Google Gemini Function Calling • Next.js 16 (App Router + SSE Proxy) • Docker • Vercel & Render

<!-- Replace with your actual screenshot path, e.g. ./docs/dashboard.png -->
<!-- ![Last Write Dashboard](./docs/dashboard.png) -->

---

## 1. Why This Exists: 5 Production Failures Solved

Standard CRUD e-commerce backends collapse under high-concurrency flash sales and multi-tenant AI workloads. **Last Write** is engineered from first principles to eliminate five real-world failure modes:

1. **The Overselling Disaster (TOCTOU Race Condition):**  
   In a naive `findUnique -> check stock -> update` flow, concurrent buyers read the same stock count simultaneously during the async DB I/O gap, overselling inventory into negative numbers. **Solved via** PostgreSQL pessimistic row-level locking (`SELECT ... FOR UPDATE`) inside an atomic **L-C-D-R** (*Lock, Check, Deduct, Receipt*) ACID transaction, backed by database-level `CHECK (stock >= 0)` and `CHECK ("walletBalance" >= 0)` constraints for defense-in-depth.
2. **The Double-Charge Disaster (Flaky Network Retries):**  
   When mobile clients retry dropped requests, standard servers double-charge users. **Solved via** a Redis atomic idempotency middleware (`SET key IN_PROGRESS NX EX 60`) that blocks concurrent in-flight duplicates with `HTTP 409 Conflict` and replays cached receipts (`X-Cache-Lookup: HIT`, 24h TTL) via `res.json` closure interception.
3. **Synchronous Thread Starvation (Downstream Latency):**  
   Processing order confirmations or notifications inside the HTTP request lifecycle exhausts database connection pools. **Solved via** **BullMQ** Redis job queues with exponential backoff (`3 attempts`) and Dead-Letter Queue (DLQ) telemetry.
4. **Hallucinating & Expensive AI Support Triage:**  
   Letting an LLM guess order states or run raw SQL risks double-refunds and wasted token budgets. **Solved via** an **Agentic Triage Copilot** backed by a SHA-256 Redis lookaside cache (`$0` cost and `<2ms` latency on repeat policy queries) and strictly typed deterministic tools (`diagnoseOrderState`, `executeAtomicRefund`) guarded by `SELECT ... FOR UPDATE`.
5. **Cross-Tenant Corruption, IDOR & AI Prompt Injection:**  
   Single-tenant demos break when multiple users test concurrently, and trusting client-supplied `userId` lets User A prompt-inject a refund on User B's order. **Solved via** Clerk stateless JWT verification, per-user isolated `Arena` sandboxes, guest preview mode (read-only default state; login required to fire bursts or use AI), `ADMIN`-only global resets, `404` responses on foreign order lookups, and SQL-enforced ownership (`WHERE id = $orderId AND "ownerId" = $reqUserId FOR UPDATE`) inside AI refund tools.

---

## 2. System Architecture

```text
┌───────────────────────────────────────────────────────────────────────────────────┐
│              NEXT.JS 16 LIVE CHAOS ARENA & COPILOT HUD (Vercel / :3001)           │
│  • Clerk Auth (<UserButton/>, /sign-in, /sign-up) + Guest Preview Mode            │
│  • Dynamic Arena Config Strip (Stock, Price ₹, Virtual Users) + My Orders Ledger  │
│  • Same-Origin SSE Proxy (/api/telemetry/stream) — attaches Bearer JWT server-side│
│  • Agentic Triage Inspector (Live Cache HIT/MISS & Deterministic Tool Audit Tags) │
└───────────────┬───────────────────────────────────┬───────────────────────────────┘
                │ HTTP + Authorization: Bearer JWT  │ Same-Origin SSE Stream (1s)
                ▼                                   ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│               DOCKERIZED EXPRESS API & BULLMQ WORKER (Render / :3000)             │
│                                                                                   │
│  [1. Clerk JWT & RBAC Guard]  ──► Stateless JWKS Verify + Lazy DB User Upsert     │
│         │                         • requireUser (per-user scope) / requireAdmin   │
│         ▼                                                                         │
│  [2. Redis Idempotency Guard] ──► SET idempotency:<UUID> IN_PROGRESS EX 60 NX     │
│         │                         • Concurrent Duplicate ──► HTTP 409 Conflict    │
│         │                         • Completed Retry      ──► Replay Cached JSON   │
│         ▼                                                                         │
│  [3. L-C-D-R Atomic Engine]   ──► PostgreSQL ACID Transaction ($transaction)      │
│         │                         • Lock User's Arena Row (SELECT ... FOR UPDATE) │
│         │                         • Lock Virtual Buyer (FOR UPDATE SKIP LOCKED)   │
│         ▼                                                                         │
│  [4. BullMQ Async Producer]   ──► Enqueues `order-processing-queue` job to Redis  │
│         │                         • Worker processes async with 3x Exp. Backoff   │
│         ▼                                                                         │
│  [5. Ownership-Guarded AI]    ──► SHA-256 Redis Cache ──► Gemini Function Calling │
│                                   • Tools enforce `ownerId = req.user.id` in SQL  │
└───────────────┬───────────────────────────────────┬───────────────────────────────┘
                │ Upstash TLS / Docker DNS (:6379)  │ TLS Connection Pool (:5432)
                ▼                                   ▼
┌───────────────────────────────────┐   ┌───────────────────────────────────────────┐
│         REDIS 7 / UPSTASH         │   │         NEON SERVERLESS POSTGRESQL        │
│  • Idempotency Locks & Payloads   │   │  • Models: User (Role/isVirtual), Arena,  │
│  • BullMQ Job Queues & DLQ State  │   │    Product, Order, WalletTransaction      │
│  • AI Prompt SHA-256 Cache (TTL)  │   │  • Strict Paisa Int + CHECK Constraints   │
└───────────────────────────────────┘   └───────────────────────────────────────────┘
```

---

## 3. Empirical Concurrency & Security Benchmarks

| Scenario | Test Setup | Expected & Observed Result |
| :--- | :--- | :--- |
| **A. Naive Checkout (CLI Baseline)** | 10 concurrent buyers vs. 5 stock (no row locks, no `CHECK` constraint) | **Oversold:** Stock corrupted to `-3` / `-5` due to TOCTOU race window. |
| **B. Naive Checkout (Live Hardened DB)** | Concurrent burst on `/api/checkout/naive` with Postgres `CHECK (stock >= 0)` | **App check fails, DB catches it:** Excess requests crash into Postgres `CHECK` constraint at `0` stock (proving defense-in-depth). |
| **C. Atomic Checkout (L-C-D-R)** | 25 virtual buyers vs. 3 stock at ₹499.50 via `/api/checkout/atomic` | **0 Oversold:** Exactly 3 `COMPLETED` orders, stock stops cleanly at `0`, 22 clean business-logic rejections. |
| **D. Idempotency Replay** | 5 simultaneous requests sharing one `Idempotency-Key` | **1 Charge Only:** 1 order created; concurrent duplicates blocked with `HTTP 409 Conflict`; subsequent retries served from Redis (`X-Cache-Lookup: HIT`). |
| **E. Cross-Tenant AI Attack** | User B asks Copilot to `"Refund order #<UserA_ID>"` | **Blocked at SQL Layer:** Returns `"Order not found"`; zero rows modified in PostgreSQL. |

---

## 4. Database Ledger Design & Invariants

* **Zero Floating-Point Currency (`src/utils/money.ts`):** All prices, order totals, and wallet balances are stored as integer **paisa** (`Int`). User-entered rupee strings (e.g., `"499.50"`) are parsed via pure string splitting (`rupees * 100 + paisa`)—never `Math.round(price * 100)`—eliminating IEEE-754 rounding drift.
* **Strict Lock Ordering (Deadlock Prevention):** Every atomic checkout acquires locks in a fixed hierarchy: `Arena` (`SELECT ... FOR UPDATE`) $\rightarrow$ virtual buyer `User` (`FOR UPDATE SKIP LOCKED`), preventing circular waits under high contention.
* **Database-Level Guardrails:** PostgreSQL `CHECK (stock >= 0)` on `Arena` and `CHECK ("walletBalance" >= 0)` on `User` guarantee that even an application-level regression cannot oversell or overdraw a wallet.
* **Zod Hard Caps & Mid-Burst Protection:** `PATCH /api/arena/config` enforces hard caps (`stock <= 10,000`, `virtualUsers <= 200`, `price <= ₹100,000`) and rejects config mutations with `HTTP 409 Conflict` if `arena.status === "RUNNING"`.

---

## 5. Quick Start (Local Development)

### Prerequisites
* Node.js 20+, `pnpm`, and Docker
* PostgreSQL database URL (Neon or local Postgres)
* Clerk application keys (`CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`)
* Google Gemini API key (`GEMINI_API_KEY`)

### 1. Configure Environment Variables
Create a root `.env` file:
```env
DATABASE_URL="postgresql://..."
REDIS_URL="redis://127.0.0.1:6379"
GEMINI_API_KEY="your_gemini_key"
CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
FRONTEND_URL="http://localhost:3001"
PORT=3000
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

### 2. Push Schema & Boot Backend + Redis (Docker Compose)
```bash
pnpm install
pnpm prisma db push
docker compose up -d --build
./scripts/system-health.sh
```

Sample watchdog output:
```text
==================================================
 LAST-WRITE (RACECART) SYSTEM HEALTH WATCHDOG
==================================================
[1/3] Checking Express API (/health)... UP (HTTP 200 in 0.003747s)
[2/3] Checking Redis Container (racecart-redis-1)... HEALTHY (PONG | Memory Used: 1.56M)
[3/3] Auditing Container Resource Footprint:
NAME               CPU %     MEM USAGE / LIMIT    NET I/O
racecart-api-1     0.15%     122.8MiB / 6.46GiB   83.4kB / 78kB
racecart-redis-1   0.66%     4.793MiB / 6.46GiB   124kB / 42.6kB
==================================================
 ALL SYSTEMS NOMINAL
==================================================
```

### 3. Launch the Next.js Dashboard
```bash
cd frontend
pnpm install
pnpm run dev
```
Open **http://localhost:3001** to preview the guest arena, sign in with Clerk, configure custom stock/price/virtual users, run bursts, inspect **My Orders**, and test the Agentic Copilot.

---

## 6. API Reference

All `/api/*` routes (except `/health`) require `Authorization: Bearer <Clerk_JWT>`.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/me` | `USER` | Returns the authenticated DB user profile and `role` (`USER` \| `ADMIN`). |
| `GET` | `/api/arena` | `USER` | Fetches or lazy-creates the logged-in user's isolated `Arena` and funded virtual buyers. |
| `PATCH` | `/api/arena/config` | `USER` | Updates `stock`, `price` (rupees string $\rightarrow$ paisa), and `virtualUsers` with Zod caps and `409` mid-burst guard. |
| `POST` | `/api/checkout/naive` | `USER` | Intentionally un-locked checkout demonstrating TOCTOU race conditions. |
| `POST` | `/api/checkout/atomic` | `USER` | Production L-C-D-R checkout guarded by `Idempotency-Key` (Redis `SET NX EX`) and Postgres `FOR UPDATE`. |
| `GET` | `/api/orders/me` | `USER` | Cursor-paginated list of orders scoped strictly to `ownerId = req.user.id`. |
| `GET` | `/api/orders/:id` | `USER` | Fetches a single order owned by the user; returns `404` for missing or foreign IDs. |
| `GET` | `/api/telemetry/stream` | `USER` | Server-Sent Events (SSE) stream pushing live per-user arena, wallet, order, and BullMQ metrics every 1s. |
| `POST` | `/api/telemetry/reset` | `ADMIN` | Resets default arena state (returns `403 FORBIDDEN` for non-admin users). |
| `POST` | `/api/ai/chat` | `USER` | Agentic Copilot with SHA-256 Redis cache and ownership-guarded SQL refund/diagnosis tools. |
| `GET` | `/health` | Public | Container liveness probe returning `200 OK`. |

---

## 7. Repository Structure

```text
├── Dockerfile                      # Alpine Node 20 container image for API + BullMQ Worker
├── docker-compose.yml              # Orchestrates API container & Redis 7 Alpine with healthchecks
├── prisma/
│   └── schema.prisma               # User (Role/isVirtual), Arena, Product, Order, WalletTransaction
├── scripts/
│   ├── bench-naive.ts              # CLI stress test reproducing TOCTOU overselling
│   ├── bench-atomic.ts             # CLI stress test proving row-locked serialization (0 oversold)
│   ├── bench-idempotency.ts        # CLI stress test proving Redis retry protection
│   └── system-health.sh            # Ubuntu Bash watchdog auditing HTTP latency & Docker stats
├── src/
│   ├── app/app.ts                  # Express app, strict CORS, Clerk middleware & route mounting
│   ├── config/                     # Singleton Prisma (Neon DB) & ioredis connections
│   ├── controllers/                # HTTP handlers (arena, checkout, order, telemetry, ai)
│   ├── middlewares/                # Clerk JWT + RBAC (auth.middleware.ts) & Redis idempotency
│   ├── queues/                     # BullMQ order-processing-queue configuration
│   ├── workers/                    # Background worker with 3x exponential backoff & DLQ logging
│   ├── services/                   # Core logic (arena, atomic/naive checkout, orders, telemetry, AI)
│   ├── routes/                     # Express route definitions
│   ├── utils/money.ts              # Pure string-to-paisa parser (zero float multiplication)
│   └── server.ts                   # Application entrypoint
└── frontend/                       # Next.js 16 (App Router) Dashboard
    ├── app/
    │   ├── api/telemetry/stream/   # Same-origin SSE proxy attaching Clerk Bearer JWT server-side
    │   ├── sign-in/ & sign-up/     # Clerk auth routes
    │   └── page.tsx                # Single-screen Chaos Arena, Copilot & My Orders HUD
    ├── components/                 # TelemetryBar, ChaosArena, CopilotChat, MyOrders
    ├── config/api.ts               # Centralized API_BASE & authFetch helper
    ├── hooks/useTelemetry.ts       # EventSource hook connected to /api/telemetry/stream
    └── proxy.ts                    # Clerk Next.js 16 middleware
```

---

## License

MIT License — see [LICENSE](./LICENSE) for details.