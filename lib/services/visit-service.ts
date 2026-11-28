import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { DepartmentCode, TokenState, VisitStatus } from "@/lib/generated/client";
import { formatTokenNumber, formatVisitNumber } from "@/lib/queue/numbering";
import { generateTrackerLink } from "@/lib/auth/tracker-link";
import { recordAuditEvent } from "@/lib/audit";
import { recomputeDepartmentWaitEstimates } from "@/lib/services/wait-service";
import { Clock, defaultClock } from "@/lib/time/clock";
import { ActorContext } from "@/lib/services/queue-service";
import { memoryCache } from "@/lib/cache";

export interface RegisterVisitInput {
  patientName?: string;
  patientPhone?: string;
  treatmentReason?: string;
  targetDepartmentCode?: DepartmentCode;
  forceNew?: boolean;
}

export class VisitService {
  static async registerVisit(
    input: RegisterVisitInput,
    actor: ActorContext,
    clock: Clock = defaultClock
  ) {
    const deptCode = input.targetDepartmentCode || DepartmentCode.C;
    const now = clock.now();

    // 1. One active token rule:
    // If a phone number is provided, check if the patient already has an active token in progress
    if (input.patientPhone && input.patientPhone.trim()) {
      const activeExistingVisit = await prisma.visit.findFirst({
        where: {
          patientPhone: input.patientPhone.trim(),
          status: VisitStatus.OPEN,
          tokens: {
            some: {
              state: { in: [TokenState.WAITING, TokenState.CALLED, TokenState.IN_SERVICE] },
            },
          },
        },
        include: {
          tokens: {
            where: {
              state: { in: [TokenState.WAITING, TokenState.CALLED, TokenState.IN_SERVICE] },
            },
            include: {
              department: true,
            },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });

      if (activeExistingVisit && activeExistingVisit.tokens.length > 0) {
        const isExpired = activeExistingVisit.trackerLinkExpiresAt < now;

        // If the old visit is expired OR the patient explicitly requested to replace/start a new visit:
        if (isExpired || input.forceNew) {
          // Auto-expire and close previous visit
          await prisma.visit.update({
            where: { id: activeExistingVisit.id },
            data: { status: VisitStatus.CLOSED, closedAt: now },
          });

          for (const t of activeExistingVisit.tokens) {
            await prisma.token.update({
              where: { id: t.id },
              data: { state: TokenState.NO_SHOW, counterId: null },
            });
            try {
              await recomputeDepartmentWaitEstimates(prisma, t.departmentId, clock);
            } catch (e) {
              console.warn("Recomputation skipped:", e);
            }
          }

          await recordAuditEvent(prisma, {
            actorUserId: actor.userId,
            actorRole: actor.role,
            action: isExpired ? "PREVIOUS_VISIT_EXPIRED" : "PREVIOUS_VISIT_REPLACED",
            departmentId: null,
            requestId: actor.requestId,
            metadata: { previousVisitNumber: activeExistingVisit.visitNumber },
          });
        } else {
          const activeToken = activeExistingVisit.tokens[0]!;
          throw AppError.conflict(
            `You already have an active token (${activeToken.number} in ${activeToken.department.name}). Each account is permitted only one active queue token at a time. Please complete or cancel your current token before generating a new one.`,
            {
              existingVisitNumber: activeExistingVisit.visitNumber,
              existingTokenNumber: activeToken.number,
              departmentName: activeToken.department.name,
              visitId: activeExistingVisit.id,
            }
          );
        }
      }
    }

    const department = await prisma.department.findUnique({
      where: { code: deptCode },
    });

    if (!department) {
      throw AppError.notFound(`Department with code ${deptCode} not found`);
    }

    const linkExpiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    const { rawLinkToken, linkHash } = generateTrackerLink();

    // Determine visit number
    const lastVisit = await prisma.visit.findFirst({
      orderBy: { createdAt: "desc" },
      select: { visitNumber: true },
    });

    let visitSeq = 1;
    if (lastVisit?.visitNumber) {
      const parsed = parseInt(lastVisit.visitNumber.replace(/^V-/, ""), 10);
      if (!isNaN(parsed)) visitSeq = parsed + 1;
    }
    const visitNumber = formatVisitNumber(visitSeq);

    // Create Visit with treatment purpose
    const visit = await prisma.visit.create({
      data: {
        visitNumber,
        status: VisitStatus.OPEN,
        patientName: input.patientName?.trim() || null,
        patientPhone: input.patientPhone?.trim() || null,
        treatmentReason: input.treatmentReason?.trim() || "Clinical Consultation",
        trackerLinkHash: linkHash,
        trackerLinkExpiresAt: linkExpiresAt,
        createdAt: now,
      },
    });

    // Determine next token sequence for the department
    const lastToken = await prisma.token.findFirst({
      where: { departmentId: department.id },
      orderBy: { seq: "desc" },
      select: { seq: true },
    });

    const tokenSeq = (lastToken?.seq || 0) + 1;
    const tokenNumber = formatTokenNumber(department.code, tokenSeq);

    // Create first Token
    const token = await prisma.token.create({
      data: {
        visitId: visit.id,
        departmentId: department.id,
        number: tokenNumber,
        seq: tokenSeq,
        state: TokenState.WAITING,
        treatmentNotes: input.treatmentReason?.trim() || null,
        createdAt: now,
      },
    });

    // Audit log
    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "VISIT_REGISTERED",
      tokenId: token.id,
      departmentId: department.id,
      fromState: null,
      toState: TokenState.WAITING,
      requestId: actor.requestId,
      metadata: { visitNumber: visit.visitNumber, tokenNumber: token.number },
    });

    // Recompute wait estimates
    try {
      await recomputeDepartmentWaitEstimates(prisma, department.id, clock);
    } catch (e) {
      console.warn("Wait estimate recomputation skipped:", e);
    }

    memoryCache.invalidate("admin:");
    memoryCache.invalidate("dept:");
    memoryCache.invalidate("tracker:");

    return {
      visit: {
        id: visit.id,
        visitNumber: visit.visitNumber,
        treatmentReason: visit.treatmentReason,
        status: visit.status,
        createdAt: visit.createdAt,
        expiresAt: visit.trackerLinkExpiresAt,
      },
      token: {
        id: token.id,
        number: token.number,
        departmentId: department.id,
        departmentName: department.name,
        departmentCode: department.code,
        state: token.state,
      },
      tracker: {
        rawLinkToken,
        expiresAt: linkExpiresAt,
      },
    };
  }

  /**
   * Cancel / Close an active visit so the patient can start a new one if desired
   */
  static async cancelVisit(visitId: string, actor: ActorContext, clock: Clock = defaultClock) {
    const now = clock.now();
    const visit = await prisma.visit.update({
      where: { id: visitId },
      data: {
        status: VisitStatus.CLOSED,
        closedAt: now,
      },
      include: {
        tokens: {
          where: {
            state: { in: [TokenState.WAITING, TokenState.CALLED, TokenState.IN_SERVICE] },
          },
        },
      },
    });

    // Close any waiting or called tokens
    for (const t of visit.tokens) {
      await prisma.token.update({
        where: { id: t.id },
        data: {
          state: TokenState.NO_SHOW,
          counterId: null,
        },
      });
      try {
        await recomputeDepartmentWaitEstimates(prisma, t.departmentId, clock);
      } catch (e) {
        console.warn("Recomputation skipped:", e);
      }
    }

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "VISIT_CANCELLED",
      departmentId: null,
      requestId: actor.requestId,
      metadata: { visitNumber: visit.visitNumber },
    });

    return { success: true, message: `Visit ${visit.visitNumber} closed successfully.` };
  }
}
