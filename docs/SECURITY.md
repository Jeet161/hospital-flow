# Security Architecture & STRIDE Threat Model

## Threat Model (STRIDE)

| Threat Category | Risk Description | Mitigation Implemented |
| --- | --- | --- |
| **Spoofing** | Attacker impersonating hospital staff or doctor | Signed, `httpOnly`, `SameSite=Lax`, `Secure` JWT sessions stored in Postgres `Session` table with instant revocation. Account lockout after 5 consecutive failures. |
| **Tampering** | Altering queue orders or token statuses | Strong Prisma transactions with row-level locking on department rows. Pure state machine enforcing strict transitions. |
| **Repudiation** | Staff denying queue actions | Append-only `AuditEvent` logged for every token state change, counter update, and transfer. |
| **Information Disclosure** | Leak of patient identity or medical queue | Privacy-by-design: tracker links use 32+ cryptographically random bytes, stored solely as SHA-256 hashes at rest. No patient names or phone numbers appear in audit events or server logs (strict Pino redaction). |
| **Denial of Service** | Token guessing or flooding API routes | PostgreSQL-backed sliding-window rate limiting on login, registration, and tracker routes. |
| **Elevation of Privilege** | Reception staff modifying admin controls or doctor queues | Strict RBAC guards (`requireRole`, `requireDepartment`) enforced in server route handlers, independent of UI. |

## HTTP Security Headers
The system middleware applies:
- `Content-Security-Policy: default-src 'self' ... frame-ancestors 'none'`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cache-Control: no-store` on all tracker and staff data routes.
