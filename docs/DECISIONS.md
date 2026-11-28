# Architecture Decision Records (ADRs)

## ADR-001: Next.js App Router Monolith with Route Handlers
- **Context**: The product requires four distinct user interfaces (Patient Tracker, Reception, Department, Admin) sharing a single unified data model.
- **Decision**: Use a single Next.js App Router application with Route Handlers under `app/api/`.
- **Consequences**: Zero inter-service network overhead, single deployment target on Vercel/Docker, shared TypeScript contracts across frontend and backend.

## ADR-002: Zero External Cache/Queue Infrastructure
- **Context**: Section 2 imposes a hard constraint prohibiting Redis, Celery, or external websocket infrastructure.
- **Decision**: Implement sliding-window rate limiting, idempotency keys, and session management directly inside PostgreSQL. Client live updates use 5-second polling with ETag cache-validation.
- **Consequences**: Radically simplifies deployment and operations while easily satisfying the 500ms p95 latency target.

## ADR-003: Pure Wait Calculation Engine with Median Baseline
- **Context**: Need explainable, trustworthy wait times that patients can rely upon.
- **Decision**: Calculate wait times via pure TypeScript functions using the observed median duration of the last 30 completed department services, dynamically allocated to the earliest available open counter.
- **Consequences**: 100% deterministic, property-testable, and free from volatile ML anomalies.

## ADR-004: Opaque Expiring Tracker Link Hashed at Rest
- **Context**: Patient privacy and mobile convenience without requiring patient sign-up or phone login.
- **Decision**: Issue a 32+ byte cryptographically random base64url link to the patient, storing only its SHA-256 hash in the `Visit` table.
- **Consequences**: If the database is compromised, tracker URLs cannot be derived. Links automatically expire after 12 hours.
