import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import dotenv from "dotenv";

dotenv.config();

// Configure WebSocket constructor for Node.js
neonConfig.webSocketConstructor = ws;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log("Applying schema DDL to Neon PostgreSQL via WebSocket Pool...");
  const client = await pool.connect();

  try {
    const ddl = `
      DO $$ BEGIN
        CREATE TYPE "DepartmentCode" AS ENUM ('R', 'C', 'L', 'P', 'K');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "CounterStatus" AS ENUM ('OPEN', 'CLOSED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "VisitStatus" AS ENUM ('OPEN', 'CLOSED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "TokenState" AS ENUM ('WAITING', 'CALLED', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "WaitEstimateStatus" AS ENUM ('OK', 'LOW_CONFIDENCE', 'UNAVAILABLE');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE "StaffRole" AS ENUM ('RECEPTION', 'DEPARTMENT', 'ADMIN');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;

      CREATE TABLE IF NOT EXISTS "departments" (
        "id" TEXT PRIMARY KEY,
        "code" "DepartmentCode" UNIQUE NOT NULL,
        "name" TEXT UNIQUE NOT NULL,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "defaultServiceMinutes" INTEGER NOT NULL DEFAULT 5,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS "counters" (
        "id" TEXT PRIMARY KEY,
        "departmentId" TEXT NOT NULL REFERENCES "departments"("id") ON DELETE CASCADE,
        "label" TEXT NOT NULL,
        "status" "CounterStatus" NOT NULL DEFAULT 'OPEN',
        "doctorName" TEXT,
        "doctorAvailable" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "counters_departmentId_status_idx" ON "counters"("departmentId", "status");

      CREATE TABLE IF NOT EXISTS "visits" (
        "id" TEXT PRIMARY KEY,
        "visitNumber" TEXT UNIQUE NOT NULL,
        "status" "VisitStatus" NOT NULL DEFAULT 'OPEN',
        "patientName" TEXT,
        "patientPhone" TEXT,
        "trackerLinkHash" TEXT UNIQUE NOT NULL,
        "trackerLinkExpiresAt" TIMESTAMPTZ NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "closedAt" TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS "visits_status_createdAt_idx" ON "visits"("status", "createdAt");

      CREATE TABLE IF NOT EXISTS "tokens" (
        "id" TEXT PRIMARY KEY,
        "visitId" TEXT NOT NULL REFERENCES "visits"("id") ON DELETE CASCADE,
        "departmentId" TEXT NOT NULL REFERENCES "departments"("id") ON DELETE RESTRICT,
        "number" TEXT NOT NULL,
        "seq" INTEGER NOT NULL,
        "state" "TokenState" NOT NULL DEFAULT 'WAITING',
        "counterId" TEXT REFERENCES "counters"("id") ON DELETE SET NULL,
        "requeueCount" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "calledAt" TIMESTAMPTZ,
        "startedAt" TIMESTAMPTZ,
        "completedAt" TIMESTAMPTZ,
        CONSTRAINT "tokens_departmentId_seq_key" UNIQUE ("departmentId", "seq")
      );
      CREATE INDEX IF NOT EXISTS "tokens_departmentId_state_createdAt_idx" ON "tokens"("departmentId", "state", "createdAt");
      CREATE INDEX IF NOT EXISTS "tokens_departmentId_completedAt_idx" ON "tokens"("departmentId", "completedAt");
      CREATE INDEX IF NOT EXISTS "tokens_visitId_state_idx" ON "tokens"("visitId", "state");

      CREATE TABLE IF NOT EXISTS "wait_estimates" (
        "tokenId" TEXT PRIMARY KEY REFERENCES "tokens"("id") ON DELETE CASCADE,
        "minutes" INTEGER,
        "status" "WaitEstimateStatus" NOT NULL DEFAULT 'OK',
        "computedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "stale" BOOLEAN NOT NULL DEFAULT false
      );

      CREATE TABLE IF NOT EXISTS "staff_users" (
        "id" TEXT PRIMARY KEY,
        "username" TEXT UNIQUE NOT NULL,
        "passwordHash" TEXT NOT NULL,
        "role" "StaffRole" NOT NULL,
        "departmentId" TEXT,
        "active" BOOLEAN NOT NULL DEFAULT true,
        "failedLogins" INTEGER NOT NULL DEFAULT 0,
        "lockedUntil" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS "sessions" (
        "id" TEXT PRIMARY KEY,
        "userId" TEXT NOT NULL REFERENCES "staff_users"("id") ON DELETE CASCADE,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "revokedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS "sessions_userId_expiresAt_idx" ON "sessions"("userId", "expiresAt");

      CREATE TABLE IF NOT EXISTS "idempotency_keys" (
        "key" TEXT NOT NULL,
        "route" TEXT NOT NULL,
        "requestHash" TEXT NOT NULL,
        "responseStatus" INTEGER NOT NULL,
        "responseBody" TEXT NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        PRIMARY KEY ("key", "route")
      );
      CREATE INDEX IF NOT EXISTS "idempotency_keys_expiresAt_idx" ON "idempotency_keys"("expiresAt");

      CREATE TABLE IF NOT EXISTS "audit_events" (
        "id" TEXT PRIMARY KEY,
        "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "actorUserId" TEXT,
        "actorRole" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "tokenId" TEXT REFERENCES "tokens"("id") ON DELETE SET NULL,
        "departmentId" TEXT REFERENCES "departments"("id") ON DELETE SET NULL,
        "fromState" "TokenState",
        "toState" "TokenState",
        "requestId" TEXT,
        "metadata" JSONB
      );
      CREATE INDEX IF NOT EXISTS "audit_events_at_idx" ON "audit_events"("at");
      CREATE INDEX IF NOT EXISTS "audit_events_departmentId_at_idx" ON "audit_events"("departmentId", "at");

      CREATE TABLE IF NOT EXISTS "rate_limits" (
        "key" TEXT PRIMARY KEY,
        "windowStart" TIMESTAMPTZ NOT NULL,
        "count" INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS "rate_limits_windowStart_idx" ON "rate_limits"("windowStart");
    `;

    await client.query(ddl);
    console.log("Neon database schema deployed successfully via WebSocket Pool!");
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch(console.error);
