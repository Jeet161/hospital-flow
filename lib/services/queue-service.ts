import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { TokenState, VisitStatus, DepartmentCode } from "@/lib/generated/client";
import { transitionTokenState } from "@/lib/queue/state-machine";
import { formatTokenNumber } from "@/lib/queue/numbering";
import { recordAuditEvent } from "@/lib/audit";
import { recomputeDepartmentWaitEstimates } from "@/lib/services/wait-service";
import { Clock, defaultClock } from "@/lib/time/clock";
import { memoryCache } from "@/lib/cache";

export interface ActorContext {
  userId?: string | null;
  role: string;
  requestId?: string | null;
}

export class QueueService {
  /**
   * FR-08: Call next waiting token.
   * Uses optimistic locking via a unique update predicate instead of FOR UPDATE lock
   * (Neon serverless doesn't support interactive transactions reliably).
   */
  static async callNext(
    departmentId: string,
    counterId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    // 1. Validate counter belongs to department and is open
    const counter = await prisma.counter.findUnique({
      where: { id: counterId },
    });

    if (!counter || counter.departmentId !== departmentId) {
      throw AppError.validation("Counter does not belong to this department");
    }

    if (counter.status !== "OPEN" || !counter.doctorAvailable) {
      throw AppError.ruleViolation("Counter is currently closed or unavailable");
    }

    // Check if counter already has an active token in CALLED or IN_SERVICE
    const activeOnCounter = await prisma.token.findFirst({
      where: {
        counterId,
        state: { in: [TokenState.CALLED, TokenState.IN_SERVICE] },
      },
    });

    if (activeOnCounter) {
      throw AppError.conflict(
        "Counter already has an active token in progress. Complete or requeue it first."
      );
    }

    // 2. Strict Specialty Isolation:
    // If the counter has a specialty, ONLY find waiting tokens matching this specialty.
    // Patients of other specialties are never routed to this doctor.
    let nextToken = null;

    if (counter?.specialty) {
      const spec = counter.specialty.toLowerCase();
      let specialtyVisitFilter: any = null;

      if (spec.includes("cardio")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "cardio", mode: "insensitive" } },
            { treatmentReason: { contains: "heart", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("ortho")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "ortho", mode: "insensitive" } },
            { treatmentReason: { contains: "bone", mode: "insensitive" } },
            { treatmentReason: { contains: "joint", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("pediatric")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "pediatric", mode: "insensitive" } },
            { treatmentReason: { contains: "child", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("derma")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "derma", mode: "insensitive" } },
            { treatmentReason: { contains: "skin", mode: "insensitive" } },
            { treatmentReason: { contains: "allergy", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("general")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "general", mode: "insensitive" } },
            { treatmentReason: { contains: "physician", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("blood count") || spec.includes("cbc")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "cbc", mode: "insensitive" } },
            { treatmentReason: { contains: "blood count", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("lipid") || spec.includes("cholesterol")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "lipid", mode: "insensitive" } },
            { treatmentReason: { contains: "cholesterol", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("glucose") || spec.includes("hba1c") || spec.includes("diabetes")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "glucose", mode: "insensitive" } },
            { treatmentReason: { contains: "hba1c", mode: "insensitive" } },
            { treatmentReason: { contains: "diabetes", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("lft") || spec.includes("kft") || spec.includes("liver") || spec.includes("kidney")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "lft", mode: "insensitive" } },
            { treatmentReason: { contains: "kft", mode: "insensitive" } },
            { treatmentReason: { contains: "liver", mode: "insensitive" } },
            { treatmentReason: { contains: "kidney", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("thyroid") || spec.includes("tsh")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "thyroid", mode: "insensitive" } },
            { treatmentReason: { contains: "tsh", mode: "insensitive" } },
          ],
        };
      } else if (spec.includes("urine")) {
        specialtyVisitFilter = {
          OR: [
            { treatmentReason: { contains: "urine", mode: "insensitive" } },
          ],
        };
      }

      if (specialtyVisitFilter) {
        // Paired Doctor & Capacity Overflow Logic:
        // Identify whether current counter is Lead or Secondary.
        const isLead = counter.label.toLowerCase().includes("lead") || !counter.label.toLowerCase().includes("secondary");

        // Find the peer doctor of the same specialty
        const peerCounter = await prisma.counter.findFirst({
          where: {
            departmentId,
            id: { not: counterId },
            specialty: counter.specialty,
            status: "OPEN",
            onEmergencyLeave: false,
          },
        });

        // Fetch all waiting tokens in FIFO order for this specialty
        const waitingForSpecialty = await prisma.token.findMany({
          where: {
            departmentId,
            state: TokenState.WAITING,
            visit: specialtyVisitFilter,
          },
          orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
        });

        if (waitingForSpecialty.length > 0) {
          if (peerCounter) {
            // Both Lead and Secondary are active
            if (isLead) {
              // Lead doctor serves the head of queue (positions 1, 2, 3...)
              nextToken = waitingForSpecialty[0];
            } else {
              // Secondary doctor serves patients from position 3 onwards (> 2 overflow)
              // If queue <= 2, secondary doctor only steps in if Lead is occupied
              if (waitingForSpecialty.length > 2) {
                // Pick the overflow patient (3rd in line, index 2), or earliest uncalled overflow
                nextToken = waitingForSpecialty[2] || waitingForSpecialty[0];
              } else {
                // If Lead already has an active patient, secondary assists with the remaining waiting patient
                nextToken = waitingForSpecialty[0];
              }
            }
          } else {
            // Single doctor active (e.g. peer is closed/emergency leave) -> takes next in FIFO
            nextToken = waitingForSpecialty[0];
          }
        }
      } else if (spec.includes("relief") || spec.includes("emergency")) {
        // Relief counter takes any emergency/unassigned waiting token
        nextToken = await prisma.token.findFirst({
          where: {
            departmentId,
            state: TokenState.WAITING,
          },
          orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
        });
      }
    } else {
      // Counter without specialty (Registration, Lab, Pharmacy, etc.)
      nextToken = await prisma.token.findFirst({
        where: {
          departmentId,
          state: TokenState.WAITING,
        },
        orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
      });
    }

    if (!nextToken) {
      return null; // Queue is empty for this specialty
    }

    const now = clock.now();
    const transition = transitionTokenState({
      currentState: nextToken.state,
      targetState: TokenState.CALLED,
      requeueCount: nextToken.requeueCount,
    });

    // 3. Assign token to counter atomically — only if still WAITING (optimistic lock)
    const updatedToken = await prisma.token.updateMany({
      where: { id: nextToken.id, state: TokenState.WAITING },
      data: {
        state: transition.nextState,
        counterId,
        calledAt: now,
        assignedDoctorName: counter?.doctorName || null,
      },
    });

    if (updatedToken.count === 0) {
      // Another staff member claimed it concurrently — retry
      throw AppError.conflict("Token was claimed by another operator. Please try again.");
    }

    // Fetch the updated token
    const claimed = await prisma.token.findUniqueOrThrow({ where: { id: nextToken.id } });

    // 4. Record audit event & Recompute wait estimates in parallel
    await Promise.all([
      recordAuditEvent(prisma, {
        actorUserId: actor.userId,
        actorRole: actor.role,
        action: "TOKEN_CALLED",
        tokenId: claimed.id,
        departmentId,
        fromState: TokenState.WAITING,
        toState: TokenState.CALLED,
        requestId: actor.requestId,
        metadata: { counterId, tokenNumber: claimed.number },
      }),
      recomputeDepartmentWaitEstimates(prisma, departmentId, clock),
    ]);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");

    return claimed;
  }

  /**
   * Start service for a CALLED token.
   */
  static async startService(
    tokenId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const token = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });

    const transition = transitionTokenState({
      currentState: token.state,
      targetState: TokenState.IN_SERVICE,
      requeueCount: token.requeueCount,
    });

    const now = clock.now();
    const updated = await prisma.token.update({
      where: { id: tokenId },
      data: {
        state: transition.nextState,
        startedAt: now,
      },
    });

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "TOKEN_STARTED",
      tokenId: token.id,
      departmentId: token.departmentId,
      fromState: token.state,
      toState: transition.nextState,
      requestId: actor.requestId,
    });

    await recomputeDepartmentWaitEstimates(prisma, token.departmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");
    return updated;
  }

  /**
   * Complete service for an IN_SERVICE token.
   * If department is Checkout (K), completes and closes the visit.
   */
  static async completeService(
    tokenId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const token = await prisma.token.findUniqueOrThrow({
      where: { id: tokenId },
      include: { department: true, visit: true },
    });

    const transition = transitionTokenState({
      currentState: token.state,
      targetState: TokenState.COMPLETED,
      requeueCount: token.requeueCount,
    });

    const now = clock.now();
    const updated = await prisma.token.update({
      where: { id: tokenId },
      data: {
        state: transition.nextState,
        completedAt: now,
      },
    });

    // Checkout (K) closes the visit
    if (token.department.code === DepartmentCode.K) {
      await prisma.visit.update({
        where: { id: token.visitId },
        data: {
          status: VisitStatus.CLOSED,
          closedAt: now,
        },
      });
    }

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "TOKEN_COMPLETED",
      tokenId: token.id,
      departmentId: token.departmentId,
      fromState: token.state,
      toState: transition.nextState,
      requestId: actor.requestId,
    });

    await recomputeDepartmentWaitEstimates(prisma, token.departmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");
    return updated;
  }

  /**
   * Mark CALLED token as NO_SHOW.
   */
  static async markNoShow(
    tokenId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const token = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });

    const transition = transitionTokenState({
      currentState: token.state,
      targetState: TokenState.NO_SHOW,
      requeueCount: token.requeueCount,
    });

    const updated = await prisma.token.update({
      where: { id: tokenId },
      data: {
        state: transition.nextState,
        counterId: null,
      },
    });

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "TOKEN_NO_SHOW",
      tokenId: token.id,
      departmentId: token.departmentId,
      fromState: token.state,
      toState: transition.nextState,
      requestId: actor.requestId,
    });

    await recomputeDepartmentWaitEstimates(prisma, token.departmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");
    return updated;
  }

  /**
   * Requeue a NO_SHOW token at the tail of the department queue (allowed only once).
   */
  static async requeueToken(
    tokenId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const token = await prisma.token.findUniqueOrThrow({ where: { id: tokenId } });

    const transition = transitionTokenState({
      currentState: token.state,
      targetState: TokenState.WAITING,
      requeueCount: token.requeueCount,
    });

    const now = clock.now();
    const updated = await prisma.token.update({
      where: { id: tokenId },
      data: {
        state: transition.nextState,
        requeueCount: transition.nextRequeueCount,
        createdAt: now, // Moves to tail of the queue
        counterId: null,
        calledAt: null,
        startedAt: null,
      },
    });

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "TOKEN_REQUEUED",
      tokenId: token.id,
      departmentId: token.departmentId,
      fromState: token.state,
      toState: transition.nextState,
      requestId: actor.requestId,
    });

    await recomputeDepartmentWaitEstimates(prisma, token.departmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");
    return updated;
  }

  /**
   * FR-10: Atomic transfer to next department.
   * Completes the old token and creates the next token sequentially.
   */
  static async transferToken(
    sourceTokenId: string,
    targetDepartmentId: string,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const sourceToken = await prisma.token.findUniqueOrThrow({
      where: { id: sourceTokenId },
      include: { department: true, visit: true },
    });

    if (sourceToken.departmentId === targetDepartmentId) {
      throw AppError.validation("Cannot transfer to the same department");
    }

    if (sourceToken.state !== TokenState.IN_SERVICE && sourceToken.state !== TokenState.CALLED) {
      throw AppError.ruleViolation("Only active tokens in CALLED or IN_SERVICE can be transferred");
    }

    const targetDept = await prisma.department.findUniqueOrThrow({
      where: { id: targetDepartmentId },
    });

    const now = clock.now();

    // 1. Complete source token
    await prisma.token.update({
      where: { id: sourceToken.id },
      data: {
        state: TokenState.COMPLETED,
        completedAt: now,
      },
    });

    // 2. Determine next sequence number for target department
    const lastToken = await prisma.token.findFirst({
      where: { departmentId: targetDepartmentId },
      orderBy: { seq: "desc" },
      select: { seq: true },
    });

    const nextSeq = (lastToken?.seq || 0) + 1;
    const nextNumber = formatTokenNumber(targetDept.code, nextSeq);

    // 3. Create target token in WAITING state
    const newToken = await prisma.token.create({
      data: {
        visitId: sourceToken.visitId,
        departmentId: targetDepartmentId,
        number: nextNumber,
        seq: nextSeq,
        state: TokenState.WAITING,
        createdAt: now,
      },
    });

    // 4. Record audit events
    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "TOKEN_TRANSFERRED",
      tokenId: sourceToken.id,
      departmentId: sourceToken.departmentId,
      fromState: sourceToken.state,
      toState: TokenState.COMPLETED,
      requestId: actor.requestId,
      metadata: { targetDepartmentId, nextTokenId: newToken.id, nextTokenNumber: newToken.number },
    });

    // 5. Recompute estimates for both affected departments
    await recomputeDepartmentWaitEstimates(prisma, sourceToken.departmentId, clock);
    await recomputeDepartmentWaitEstimates(prisma, targetDepartmentId, clock);
    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");

    return newToken;
  }
}
