# Last Write

**High-Concurrency Flash-Sale Transaction Engine, Distributed Idempotency Guard & Agentic Triage Copilot**

> **Tech Stack:** Node.js (TypeScript) • Express • PostgreSQL (Neon) • Prisma ORM • Redis 7 • BullMQ • Google Gemini Function Calling • Next.js (App Router + SSE) • Docker & Ubuntu Bash

---

## 1. Why This Exists: The 4 Flash-Sale Failures It Solves

Standard CRUD e-commerce backends collapse under high-concurrency flash sales (e.g., 10,000 users clicking "Buy" at 12:00:00.001 PM for 5 remaining items). **Last Write** is engineered from first principles to eliminate four production failure modes:

1. **The Overselling Disaster (TOCTOU Race Condition):**  
   In a naive `findUnique -> check stock -> update` flow, 10 concurrent buyers read `quantity = 5` simultaneously during the asynchronous database I/O gap ($\Delta t$), overselling inventory into negative numbers (`-5`). **Solved via** PostgreSQL pessimistic row-level locking (`SELECT ... FOR UPDATE`) inside an atomic **L-C-D-R** (*Lock, Check, Deduct, Receipt*) ACID transaction.
2. **The Double-Charge Disaster (Flaky Network Retries):**  
   When a user on unstable mobile data taps "Pay" multiple times or experiences a dropped HTTP response, standard servers process duplicate charges. **Solved via** a Redis atomic idempotency middleware (`SET key IN_PROGRESS NX EX 60`) that blocks concurrent duplicate in-flight requests with `HTTP 409 Conflict` and replays cached receipts (`X-Cache-Lookup: HIT` with 24h `86400s` TTL) via `res.json` closure interception.
3. **Synchronous Thread Starvation (Downstream Webhook Latency):**  
   Waiting for third-party payment notifications or email receipts inside the HTTP request lifecycle exhausts database connection pools. **Solved via** **BullMQ** Redis job queues with exponential backoff (`3 attempts`) and Dead-Letter Queue (DLQ) telemetry.
4. **Hallucinating & Expensive AI Support Triage:**  
   Allowing an LLM to guess order states or run raw SQL risks double-refunding users and burning token budgets on repeated questions. **Solved via** an **Agentic Triage Copilot** backed by a SHA-256 Redis lookaside cache (`$0` cost and `<2ms` latency on repeat policy queries) and strictly typed deterministic tools (`diagnoseOrderState`, `executeAtomicRefund`) guarded by `SELECT ... FOR UPDATE`.

---

## 2. System Architecture

```text
┌───────────────────────────────────────────────────────────────────────────────────┐
│                   NEXT.JS LIVE CHAOS ARENA & COPILOT HUD (:3001)                  │
│  • EventSource (SSE) Real-Time Telemetry Bar (1s push interval, 0 polling)        │
│  • Chaos Triggers: 10x Naive Burst | 10x Atomic Burst | 5x Idempotency Replay     │
│  • Agentic Triage Inspector (Live Cache HIT/MISS & Deterministic Tool Audit Tags) │
└───────────────┬───────────────────────────────────┬───────────────────────────────┘
                │ HTTP POST (Checkout / AI)         │ TCP Keep-Alive Stream (SSE)
                ▼                                   ▼
┌───────────────────────────────────────────────────────────────────────────────────┐
│                  DOCKERIZED EXPRESS API & BULLMQ WORKER (:3000)                   │
│                                                                                   │
│  [1. Redis Idempotency Guard] ──► SET idempotency:<UUID> IN_PROGRESS EX 60 NX     │
│         │                         • Concurrent Duplicate ──► HTTP 409 Conflict    │
│         │                         • Completed Retry      ──► Replay Cached JSON   │
│         ▼                                                                         │
│  [2. L-C-D-R Atomic Engine]   ──► PostgreSQL ACID Transaction ($transaction)      │
│         │                         • Lock Product Row (SELECT ... FOR UPDATE)      │
│         │                         • Deduct User Wallet (Paisa Int) & Create Order │
│         ▼                                                                         │
│  [3. BullMQ Async Producer]   ──► Enqueues `order.completed` job to Redis         │
│         │                         • Worker processes async with 3x Exp. Backoff   │
│         ▼                                                                         │
│  [4. Agentic AI Copilot]      ──► SHA-256 Redis Cache ──► Gemini 3.5 Flash-Lite   │
│                                   • Tools: diagnoseOrderState / executeAtomicRefund│
└───────────────┬───────────────────────────────────┬───────────────────────────────┘
                │ Internal Docker DNS (:6379)       │ TLS Connection Pool (:5432)
                ▼                                   ▼
┌───────────────────────────────────┐   ┌───────────────────────────────────────────┐
│      REDIS 7 ALPINE CONTAINER     │   │         NEON SERVERLESS POSTGRESQL        │
│  • Idempotency Locks & Payloads   │   │  • Models: User, Product, Order,          │
│  • BullMQ Job Queues & DLQ State  │   │    WalletTransaction (Indexed B-Trees)    │
│  • AI Prompt SHA-256 Cache (TTL)  │   │  • Strict Integer Accounting              │
└───────────────────────────────────┘   └───────────────────────────────────────────┘
```

---

## 3. Empirical Concurrency & Chaos Benchmarks

All benchmarks can be reproduced live via the **Next.js Chaos Arena UI** (`http://localhost:3001`) or CLI scripts (`scripts/bench-naive.ts`, `scripts/bench-atomic.ts`, `scripts/bench-idempotency.ts`).

**Baseline Arena State:** Warehouse Stock = `5 units` | User Wallet = `₹500` (`100` per unit) | Concurrency Load = `10 parallel requests`

| Chaos Scenario | Concurrency Load | Endpoint Tested | Orders Fulfilled | Rejected Requests | Final Warehouse Stock | System Integrity Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Scenario A: Naive Race** | `10` Parallel Buyers (`Promise.allSettled`) | `POST /api/checkout/naive` | `8 - 10` (Oversold!) | `0 - 2` | **`-3` to `-5` (Corrupted)** | **FAILED:** Classic TOCTOU read-modify-write race window. |
| **Scenario B: Atomic Engine** | `10` Parallel Buyers (Unique UUIDs) | `POST /api/checkout/atomic` | **Exactly `5`** | **Exactly `5`** (`HTTP 400`) | **Strictly `0`** | **PASSED:** Serialized via `SELECT ... FOR UPDATE` row lock. |
| **Scenario C: Flaky 4G Replay** | `5` Parallel Retries (Identical UUID) | `POST /api/checkout/atomic` | **Exactly `1`** | **`4` Blocked** (`HTTP 409`) | **Strictly `4`** | **PASSED:** Zero double-charges via Redis `SET NX EX`. |
| **Scenario D: AI Double-Refund** | `2` Sequential Refund Requests | `POST /api/ai/chat` | `1` Refunded | `1` Blocked (Already Cancelled) | Incremented **`+1`** | **PASSED:** Pessimistic lock on `Order` prevents double credit. |

---

## 4. Database Invariants & Deadlock-Free Lock Hierarchy

* **Integer Financial Ledger (Zero IEEE-754 Float Drift):** All currency values (`Product.price`, `User.walletBalance`, `Order.totalAmount`, `WalletTransaction.amount`) are stored as strict integers (`Int`), eliminating floating-point rounding errors (`0.1 + 0.2 !== 0.3`).
* **Global Lock Ordering (`Product ──► User`):** Every checkout mutation acquires row locks in a deterministic global direction:
  1. Lock `Product` via `SELECT id, price, quantity FROM "Product" WHERE id = $1 FOR UPDATE`.
  2. Validate stock immediately (fail-fast before touching the `User` table if sold out).
  3. Lock and deduct `User` via an atomic conditional predicate (`UPDATE "User" SET "walletBalance" = "walletBalance" - $1 WHERE id = $2 AND "walletBalance" >= $1 RETURNING "walletBalance"`).
  Because circular lock waits are impossible, deadlocks cannot occur even when a single user fires concurrent requests across multiple products.
* **Immutable Audit Trail:** Every balance mutation writes a corresponding `DEBIT` or `CREDIT` record to `WalletTransaction` with `balanceAfter` and `orderId` inside the same ACID transaction boundary.

---

## 5. Quick Start (Docker Compose & Linux Watchdog)

### Prerequisites
* Docker & Docker Compose
* Node.js 20+ & `pnpm` (for the Next.js frontend and CLI benchmark scripts)
* A PostgreSQL connection string (`DATABASE_URI`) and Google Gemini API Key (`GEMINI_API_KEY`) in `.env`

### 1. Boot the Containerized Backend & Redis
```bash
git clone https://github.com/sawgatio/Last-Write.git
cd Last-Write

# Build and start the Express API + BullMQ Worker + Redis 7 containers
docker compose up -d --build
```

### 2. Verify Container Health & Resource Footprint
Run the included Bash watchdog script to verify HTTP liveness, Redis ping/memory, and Linux cgroup container stats:
```bash
chmod +x scripts/system-health.sh
./scripts/system-health.sh
```
**Sample Output:**
```text
==================================================
 LAST-WRITE (RACECART) SYSTEM HEALTH WATCHDOG
==================================================
[1/3] Checking Express API (/health)... UP (HTTP 200 in 0.003747s)
[2/3] Checking Redis Container (racecart-redis-1)... HEALTHY (PONG | Memory Used: 1.56M)
[3/3] Auditing Container Resource Footprint:
NAME               CPU %     MEM USAGE / LIMIT     NET I/O
racecart-api-1     0.15%     122.8MiB / 6.46GiB    83.4kB / 78kB
racecart-redis-1   0.66%     4.793MiB / 6.46GiB    124kB / 42.6kB
==================================================
 ALL SYSTEMS NOMINAL
==================================================
```

### 3. Launch the Next.js Live Chaos Arena Dashboard
```bash
cd frontend
pnpm install
pnpm run dev
```
Open **`http://localhost:3001`** in your browser to trigger live concurrency bursts, watch real-time SSE telemetry, and test the Agentic Triage Copilot.

---

## 6. API Reference

| Method | Endpoint | Headers | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/checkout/naive` | `Content-Type: application/json` | Intentionally vulnerable checkout without row locks (reproduces TOCTOU overselling). |
| `POST` | `/api/checkout/atomic` | `Idempotency-Key: <UUID>` | Production L-C-D-R atomic checkout guarded by Redis `SET NX EX` and Postgres `FOR UPDATE`. |
| `GET` | `/api/telemetry/stream` | `Accept: text/event-stream` | Server-Sent Events (SSE) stream pushing live stock, wallet, order, and BullMQ metrics every 1s. |
| `POST` | `/api/telemetry/reset` | `Content-Type: application/json` | Resets arena stock (`5`), user wallet (`₹500`), and clears previous test orders. |
| `POST` | `/api/ai/chat` | `Content-Type: application/json` | Agentic Copilot endpoint with 500-token guard, SHA-256 Redis cache, and deterministic DB tools. |
| `GET` | `/health` | — | Container liveness probe returning `200 OK`. |

---

## 7. Repository Structure

```text
├── Dockerfile                      # Alpine Node 20 container image for API + BullMQ Worker
├── docker-compose.yml              # Orchestrates API container & Redis 7 Alpine with healthchecks
├── prisma/
│   └── schema.prisma               # User, Product, Order, WalletTransaction models & enums
├── scripts/
│   ├── bench-naive.ts              # CLI stress test proving TOCTOU overselling (-5 stock)
│   ├── bench-atomic.ts             # CLI stress test proving row-locked serialization (0 oversold)
│   ├── bench-idempotency.ts        # CLI stress test proving Redis retry protection
│   └── system-health.sh            # Ubuntu Bash watchdog auditing HTTP latency & Docker stats
├── src/
│   ├── config/                     # Singleton Prisma (Neon DB) & ioredis connections
│   ├── controllers/                # Express HTTP handlers (checkout, telemetry, AI)
│   ├── middlewares/                # Redis SET NX EX idempotency & res.json interception
│   ├── queues/                     # BullMQ order notification queue configuration
│   ├── workers/                    # Background worker with 3x exponential backoff & DLQ logging
│   ├── services/                   # Core business logic (L-C-D-R checkout, SSE telemetry, Gemini tools)
│   ├── routes/                     # Express route definitions
│   └── server.ts                   # Application entrypoint
└── frontend/                       # Next.js (App Router) Chaos Arena & AI Copilot Dashboard
```