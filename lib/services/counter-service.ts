import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { CounterStatus } from "@/lib/generated/client";
import { recomputeDepartmentWaitEstimates } from "@/lib/services/wait-service";
import { Clock, defaultClock } from "@/lib/time/clock";
import { ActorContext } from "@/lib/services/queue-service";
import { recordAuditEvent } from "@/lib/audit";
import { memoryCache } from "@/lib/cache";

export class CounterService {
  /**
   * FR-12: Update counter status or doctor availability.
   * Triggers immediate wait-time recomputation for all affected tokens.
   */
  static async updateCounter(
    counterId: string,
    updates: { status?: CounterStatus; doctorAvailable?: boolean },
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const counter = await prisma.counter.findUniqueOrThrow({
      where: { id: counterId },
    });

    if (!counter) {
      throw AppError.notFound("Counter not found");
    }

    const updated = await prisma.counter.update({
      where: { id: counterId },
      data: {
        ...(updates.status ? { status: updates.status } : {}),
        ...(typeof updates.doctorAvailable === "boolean"
          ? { doctorAvailable: updates.doctorAvailable }
          : {}),
      },
    });

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "COUNTER_UPDATED",
      departmentId: counter.departmentId,
      requestId: actor.requestId,
      metadata: { counterId, updates },
    });

    // Recompute estimates for this department
    await recomputeDepartmentWaitEstimates(prisma, counter.departmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");
    return updated;
  }
}
