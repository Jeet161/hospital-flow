# Architecture Specification

## Layering Model
```
app/ (Next.js App Router & Route Handlers)
  ├── (public)/track/[linkId]  -> Patient Tracker (No auth, opaque link)
  ├── (staff)/reception/       -> Reception Desk (RECEPTION role)
  ├── (staff)/department/[code]-> Department Desks (DEPARTMENT role)
  ├── (staff)/admin/           -> Operations Console (ADMIN role)
  └── api/                     -> Thin REST API handlers
lib/ (Pure Core & Business Services)
  ├── contracts/               -> Zod schemas for request/response validation
  ├── wait/                    -> Pure wait calculation engine
  ├── queue/                   -> Pure queue state machine & numbering
  ├── services/                -> Business rules & database transactions
  ├── auth/                    -> JWT sessions, hashing, and RBAC guards
  ├── idempotency/             -> Postgres-backed idempotency service
  ├── ratelimit/               -> Postgres-backed sliding-window rate limiter
  ├── audit/                   -> Append-only audit logger (PII scrubbed)
  └── db/                      -> Prisma client singleton
```

## Concurrency & Atomicity
1. **Department Row Locking**: All `callNext` invocations execute inside `$transaction` taking an exclusive row lock (`SELECT id FROM departments WHERE id = $id FOR UPDATE`). This guarantees that concurrent staff calls on the same department queue never double-assign the same patient token.
2. **Deterministic Locking Order**: Inter-department transfers lock departments in lexicographically sorted ID order, completely preventing circular deadlocks.
3. **Idempotency Guarantee**: Mutating routes accept an `Idempotency-Key` header. Requests with identical keys return the cached status and payload without duplicating state.
