import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { recomputeDepartmentWaitEstimates } from "@/lib/services/wait-service";
import { Clock, defaultClock } from "@/lib/time/clock";
import { ActorContext } from "@/lib/services/queue-service";
import { recordAuditEvent } from "@/lib/audit";
import { memoryCache } from "@/lib/cache";

export class DoctorEmergencyService {
  /**
   * Handle Doctor Emergency Departure:
   * 1. Marks doctor counter as onEmergencyLeave = true, doctorAvailable = false, status = CLOSED
   * 2. Automatically reassigns any active IN_SERVICE or CALLED patient to an on-call relief counter
   * 3. Triggers immediate wait time recomputation for remaining patients
   */
  static async handleDoctorEmergency(
    counterId: string,
    reliefCounterId?: string,
    reason?: string,
    actor: ActorContext = { role: "ADMIN" },
    clock: Clock = defaultClock
  ) {
    const departingCounter = await prisma.counter.findUniqueOrThrow({
      where: { id: counterId },
      include: { department: true },
    });

    // 1. Mark departing counter on emergency leave
    await prisma.counter.update({
      where: { id: counterId },
      data: {
        onEmergencyLeave: true,
        doctorAvailable: false,
        status: "CLOSED",
      },
    });

    // Find relief counter: prioritize the second doctor of the EXACT SAME specialization
    let targetRelief = null;
    if (reliefCounterId) {
      targetRelief = await prisma.counter.findUnique({
        where: { id: reliefCounterId },
      });
    } else {
      // 1. First look for the peer doctor with the exact same specialization in this department
      if (departingCounter.specialty) {
        targetRelief = await prisma.counter.findFirst({
          where: {
            departmentId: departingCounter.departmentId,
            id: { not: counterId },
            specialty: departingCounter.specialty,
            onEmergencyLeave: false,
          },
        });
      }

      // 2. Fallback to any other doctor/relief desk in the department if peer is unavailable
      if (!targetRelief) {
        targetRelief = await prisma.counter.findFirst({
          where: {
            departmentId: departingCounter.departmentId,
            id: { not: counterId },
            onEmergencyLeave: false,
          },
        });
      }
    }

    let reassignedToken = null;

    // 2. Transfer active patient and all waiting tokens assigned to departing doctor
    const activeToken = await prisma.token.findFirst({
      where: {
        counterId,
        state: { in: ["CALLED", "IN_SERVICE"] },
      },
    });

    if (targetRelief) {
      // Ensure target relief counter is OPEN and ready to receive patients
      await prisma.counter.update({
        where: { id: targetRelief.id },
        data: {
          status: "OPEN",
          doctorAvailable: true,
          onEmergencyLeave: false,
        },
      });

      if (activeToken) {
        reassignedToken = await prisma.token.update({
          where: { id: activeToken.id },
          data: {
            counterId: targetRelief.id,
            assignedDoctorName: targetRelief.doctorName,
            treatmentNotes: `Urgent emergency handoff: transferred to ${targetRelief.doctorName} (${targetRelief.label}). Reason: ${reason || "Primary doctor called for hospital emergency"}`,
          },
        });
      }

      // Reassign all waiting tokens previously tagged with departing doctor
      await prisma.token.updateMany({
        where: {
          departmentId: departingCounter.departmentId,
          state: "WAITING",
          assignedDoctorName: departingCounter.doctorName,
        },
        data: {
          assignedDoctorName: targetRelief.doctorName,
          treatmentNotes: `Doctor called for emergency. Seamlessly reassigned to ${targetRelief.doctorName} (${targetRelief.label}).`,
        },
      });
    } else {
      if (activeToken) {
        // Revert active token to head of WAITING line so they are prioritized next
        reassignedToken = await prisma.token.update({
          where: { id: activeToken.id },
          data: {
            state: "WAITING",
            counterId: null,
            assignedDoctorName: null,
            treatmentNotes: `Doctor called away for emergency. Priority requeued for next available clinician.`,
          },
        });
      }
    }

    // Record audit event
    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "DOCTOR_EMERGENCY_DEPARTURE",
      departmentId: departingCounter.departmentId,
      requestId: actor.requestId,
      metadata: {
        departingDoctor: departingCounter.doctorName,
        counter: departingCounter.label,
        reliefDoctor: targetRelief?.doctorName || null,
        reassignedTokenNumber: reassignedToken?.number || null,
        reason: reason || "Emergency hospital procedure",
      },
    });

    // Recompute wait estimates
    try {
      await recomputeDepartmentWaitEstimates(prisma, departingCounter.departmentId, clock);
    } catch (e) {
      console.warn("Recomputation skipped:", e);
    }

    memoryCache.invalidate("admin:");
    memoryCache.invalidate("tracker:");

    return {
      departingDoctor: departingCounter.doctorName,
      departingCounter: departingCounter.label,
      reliefDoctor: targetRelief?.doctorName || null,
      reliefCounter: targetRelief?.label || null,
      reassignedToken: reassignedToken ? reassignedToken.number : null,
      message: targetRelief
        ? `${departingCounter.department?.code === "L" ? "Lab Bench Emergency" : "Doctor Emergency"} logged. Patient transferred to secondary specialist ${targetRelief.doctorName} (${targetRelief.label}).`
        : `Emergency logged. Counter closed and active patient returned to priority queue.`,
    };
  }

  /**
   * Return Doctor from Emergency / Restore Counter
   */
  static async restoreDoctorCounter(
    counterId: string,
    actor: ActorContext = { role: "ADMIN" }
  ) {
    const counter = await prisma.counter.update({
      where: { id: counterId },
      data: {
        onEmergencyLeave: false,
        doctorAvailable: true,
        status: "OPEN",
      },
    });

    await recordAuditEvent(prisma, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "DOCTOR_RETURNED",
      departmentId: counter.departmentId,
      metadata: { doctorName: counter.doctorName, counter: counter.label },
    });

    memoryCache.invalidate("admin:");
    memoryCache.invalidate("tracker:");

    return counter;
  }
}
