import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { recordAuditEvent } from "@/lib/audit";

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    throw AppError.auth("Unauthorized cron caller");
  }

  const now = new Date();
  const retentionThreshold = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 days after close

  // 1. Purge expired idempotency keys
  const idRes = await prisma.idempotencyKey.deleteMany({
    where: { expiresAt: { lt: now } },
  });
  const purgedIdempotency = idRes.count;

  // 2. Purge rate limit counters older than 1 hour
  const rlRes = await prisma.rateLimit.deleteMany({
    where: { windowStart: { lt: new Date(now.getTime() - 60 * 60 * 1000) } },
  });
  const purgedRateLimits = rlRes.count;

  // 3. Anonymize patient PII on closed visits past retention threshold
  const vRes = await prisma.visit.updateMany({
    where: {
      status: "CLOSED",
      closedAt: { lt: retentionThreshold },
      OR: [{ patientName: { not: null } }, { patientPhone: { not: null } }],
    },
    data: {
      patientName: null,
      patientPhone: null,
    },
  });
  const anonymizedVisits = vRes.count;

  await recordAuditEvent(prisma, {
    actorRole: "CRON_WORKER",
    action: "RETENTION_PURGE",
    requestId,
    metadata: { purgedIdempotency, purgedRateLimits, anonymizedVisits },
  });

  return {
    status: "ok",
    purgedIdempotency,
    purgedRateLimits,
    anonymizedVisits,
    timestamp: now.toISOString(),
  };
});
