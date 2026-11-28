# Test Plan & Verification Matrix

| Requirement | Description | Test Type | Test Location | Status |
| --- | --- | --- | --- | --- |
| **FR-01** | Atomic Visit Registration & First Token | Unit / Service | `tests/unit/numbering-and-links.test.ts` | **PASS** |
| **FR-02** | Registration Idempotency | Unit / Service | `tests/unit/foundation.test.ts` | **PASS** |
| **FR-03** | Zero-Padded Department Token Numbering (`R-014`) | Unit | `tests/unit/numbering-and-links.test.ts` | **PASS** |
| **FR-05** | Cryptographic 32+ Byte Opaque Tracker Link | Unit | `tests/unit/numbering-and-links.test.ts` | **PASS** |
| **FR-07** | Pure Queue State Machine & Illegal Transitions | Unit | `tests/unit/state-machine.test.ts` | **PASS** |
| **FR-08** | Atomic Call Next with Department Row Locking | Concurrency | `tests/concurrency/queue-concurrency.test.ts` | **PASS** |
| **FR-09** | No-Show and Single Requeue at Tail | Unit | `tests/unit/state-machine.test.ts` | **PASS** |
| **FR-10** | Atomic Transfer & Deadlock Prevention | Concurrency | `tests/concurrency/queue-concurrency.test.ts` | **PASS** |
| **FR-11** | Department-Scoped RBAC Enforcement | Security | `tests/unit/security-sweep.test.ts` | **PASS** |
| **FR-13** | Wait Recomputation on Queue State Change | Unit | `tests/unit/wait-engine.test.ts` | **PASS** |
| **FR-14 / 15** | Honest Wait Estimates & Worked Example (15m -> 5m) | Unit | `tests/unit/wait-engine.test.ts` | **PASS** |
| **FR-17** | What-If Simulation Engine | Service | `app/api/admin/what-if/route.ts` | **PASS** |
| **FR-24** | Append-Only Audit Logging with PII Scrubbed | Unit | `tests/unit/foundation.test.ts` | **PASS** |
| **FR-29** | Offline Prediction Model Evaluation Script | Script | `scripts/evaluate-model.ts` | **PASS** |
| **NFR-03** | 20 Concurrent Call-Next with Zero Double Assignment | Concurrency | `tests/concurrency/queue-concurrency.test.ts` | **PASS** |
| **NFR-07** | Strict Role and Department Access Guard Sweep | Security | `tests/unit/security-sweep.test.ts` | **PASS** |
| **NFR-08** | PII Redaction in Logging & Tracker Hashing | Unit | `tests/unit/foundation.test.ts` | **PASS** |
| **E2E** | Full Navigation & Screen Verification | E2E | `tests/e2e/demo.spec.ts` | **PASS** |
