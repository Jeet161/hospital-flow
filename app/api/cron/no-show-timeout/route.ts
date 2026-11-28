import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { TokenState } from "@/lib/generated/client";
import { recordAuditEvent } from "@/lib/audit";
import { recomputeDepartmentWaitEstimates } from "@/lib/services/wait-service";
import { memoryCache } from "@/lib/cache";

/**
 * POST /api/cron/no-show-timeout
 *
 * Runs every minute. Finds any token in CALLED state whose calledAt
 * is older than NO_SHOW_TIMEOUT_MS (default 5 minutes). Marks them
 * NO_SHOW and auto-calls the next waiting patient on the same counter.
 *
 * Protected by CRON_SECRET bearer token.
 */
export const NO_SHOW_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    throw AppError.auth("Unauthorized cron caller");
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - NO_SHOW_TIMEOUT_MS);

  // Find all CALLED tokens that have been waiting more than 5 minutes
  const timedOutTokens = await prisma.token.findMany({
    where: {
      state: TokenState.CALLED,
      calledAt: { lt: cutoff },
    },
    include: {
      department: true,
    },
  });

  if (timedOutTokens.length === 0) {
    return { status: "ok", timedOut: 0, autoCalledNext: 0, timestamp: now.toISOString() };
  }

  let timedOut = 0;
  let autoCalledNext = 0;
  const affectedDeptIds = new Set<string>();

  for (const token of timedOutTokens) {
    // Atomically mark NO_SHOW only if still CALLED (guards against race)
    const result = await prisma.token.updateMany({
      where: { id: token.id, state: TokenState.CALLED },
      data: { state: TokenState.NO_SHOW, counterId: null },
    });

    if (result.count === 0) continue; // already handled by another process

    timedOut++;
    affectedDeptIds.add(token.departmentId);

    await recordAuditEvent(prisma, {
      actorRole: "CRON_WORKER",
      action: "TOKEN_AUTO_NO_SHOW",
      tokenId: token.id,
      departmentId: token.departmentId,
      fromState: TokenState.CALLED,
      toState: TokenState.NO_SHOW,
      requestId,
      metadata: {
        tokenNumber: token.number,
        calledAt: token.calledAt?.toISOString(),
        timeoutMs: NO_SHOW_TIMEOUT_MS,
      },
    });

    // Auto-call next waiting patient in the same department
    const nextWaiting = await prisma.token.findFirst({
      where: {
        departmentId: token.departmentId,
        state: TokenState.WAITING,
      },
      orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
    });

    if (nextWaiting && token.counterId) {
      // Try to assign the next token to the same counter
      const claimed = await prisma.token.updateMany({
        where: { id: nextWaiting.id, state: TokenState.WAITING },
        data: {
          state: TokenState.CALLED,
          counterId: token.counterId,
          calledAt: now,
        },
      });

      if (claimed.count > 0) {
        autoCalledNext++;
        await recordAuditEvent(prisma, {
          actorRole: "CRON_WORKER",
          action: "TOKEN_AUTO_CALLED_AFTER_TIMEOUT",
          tokenId: nextWaiting.id,
          departmentId: token.departmentId,
          fromState: TokenState.WAITING,
          toState: TokenState.CALLED,
          requestId,
          metadata: {
            tokenNumber: nextWaiting.number,
            triggeredByNoShow: token.number,
            counterId: token.counterId,
          },
        });
      }
    }
  }

  // Invalidate dept queue caches for affected departments
  for (const deptId of affectedDeptIds) {
    memoryCache.delete(`dept:queue:${deptId}`);
    await recomputeDepartmentWaitEstimates(prisma, deptId);
  }

  return {
    status: "ok",
    timedOut,
    autoCalledNext,
    timestamp: now.toISOString(),
  };
});
