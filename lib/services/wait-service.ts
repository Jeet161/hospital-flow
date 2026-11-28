import { prisma } from "@/lib/db";
import { TokenState, WaitEstimateStatus } from "@/lib/generated/client";
import { calculateWaitEstimates } from "@/lib/wait/engine";
import { Clock, defaultClock } from "@/lib/time/clock";

/**
 * Recompute Department Wait Estimates:
 * Parallelized with Promise.all across all fetch & write queries.
 */
export async function recomputeDepartmentWaitEstimates(
  client: typeof prisma,
  departmentId: string,
  clock: Clock = defaultClock
): Promise<void> {
  // Fetch department, completed tokens, active tokens, and waiting tokens in parallel!
  const [department, completedTokens, activeTokens, waitingTokens] = await Promise.all([
    client.department.findUniqueOrThrow({
      where: { id: departmentId },
      include: {
        counters: true,
      },
    }),
    client.token.findMany({
      where: {
        departmentId,
        state: TokenState.COMPLETED,
        startedAt: { not: null },
        completedAt: { not: null },
      },
      orderBy: { completedAt: "desc" },
      take: 30,
      select: { startedAt: true, completedAt: true },
    }),
    client.token.findMany({
      where: {
        departmentId,
        state: TokenState.IN_SERVICE,
        counterId: { not: null },
      },
      select: { counterId: true, startedAt: true },
    }),
    client.token.findMany({
      where: {
        departmentId,
        state: TokenState.WAITING,
      },
      orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
      select: { id: true, seq: true, createdAt: true },
    }),
  ]);

  const durations = completedTokens.map((t) => {
    const diff = (t.completedAt!.getTime() - t.startedAt!.getTime()) / (60 * 1000);
    return Math.max(1, Math.round(diff));
  });

  const activeTokenMap = new Map<string, Date>();
  for (const at of activeTokens) {
    if (at.counterId && at.startedAt) {
      activeTokenMap.set(at.counterId, at.startedAt);
    }
  }

  const countersInput = department.counters.map((c) => ({
    id: c.id,
    isOpen: c.status === "OPEN",
    doctorAvailable: c.doctorAvailable,
    activeTokenStartedAt: activeTokenMap.get(c.id) || null,
  }));

  const engineOutput = calculateWaitEstimates({
    departmentDefaultMinutes: department.defaultServiceMinutes,
    recentCompletedDurationsMinutes: durations,
    counters: countersInput,
    waitingTokens,
    clock,
  });

  // Update wait estimates concurrently!
  const now = clock.now();
  if (engineOutput.estimates.length > 0) {
    await Promise.all(
      engineOutput.estimates.map((est) =>
        client.waitEstimate.upsert({
          where: { tokenId: est.tokenId },
          create: {
            tokenId: est.tokenId,
            minutes: est.minutes,
            status: est.status as WaitEstimateStatus,
            computedAt: now,
            stale: false,
          },
          update: {
            minutes: est.minutes,
            status: est.status as WaitEstimateStatus,
            computedAt: now,
            stale: false,
          },
        })
      )
    );
  }
}
