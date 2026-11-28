# REST API Specification

All API endpoints return JSON and use consistent error formatting:
```json
{
  "error": {
    "code": "VALIDATION_ERROR | AUTH_ERROR | FORBIDDEN | NOT_FOUND | CONFLICT | RULE_VIOLATION | RATE_LIMITED | INTERNAL_ERROR",
    "message": "Human readable error message",
    "requestId": "uuid",
    "details": {}
  }
}
```

## Endpoints

### Public Endpoints
- `GET /api/health` -> System liveness probe.
- `GET /api/ready` -> Database connectivity probe.
- `POST /api/auth/login` -> Authenticates staff and sets `hospitalflow_session` cookie.
- `POST /api/auth/logout` -> Revokes active session.
- `GET /api/track/:linkId` -> Retrieves real-time token status, patients ahead, approximate wait time, and timeline. Rate-limited and ETag enabled.

### Staff Endpoints
- `POST /api/visits` -> Registers a patient and issues the first department token (Requires `RECEPTION` or `ADMIN` role). Supports `Idempotency-Key`.
- `GET /api/departments` -> Lists departments and counter statuses.
- `GET /api/departments/:id/queue` -> Fetches ordered waiting and in-service tokens.
- `POST /api/departments/:id/call-next` -> Atomically claims the head waiting token.
- `POST /api/tokens/:id/start` -> Moves token from CALLED to IN_SERVICE.
- `POST /api/tokens/:id/complete` -> Completes token service.
- `POST /api/tokens/:id/no-show` -> Marks patient absent.
- `POST /api/tokens/:id/requeue` -> Requeues patient at queue tail (once).
- `POST /api/tokens/:id/transfer` -> Atomically completes current token and creates next department token.
- `PATCH /api/counters/:id` -> Updates counter status (OPEN/CLOSED) and doctor availability.

### Admin Endpoints
- `GET /api/admin/dashboard` -> Overview of waiting counts, oldest wait, and congestion flags.
- `POST /api/admin/what-if` -> Previews wait-time reduction before opening a counter.
- `GET /api/admin/flow` -> Returns stage distribution and inter-stage transfer analytics.
- `POST /api/cron/purge` -> Maintenance retention cron job (Requires `Bearer CRON_SECRET`).
