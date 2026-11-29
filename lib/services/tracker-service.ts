import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { TokenState, WaitEstimateStatus } from "@/lib/generated/client";
import { memoryCache } from "@/lib/cache";
import { TimetableService } from "@/lib/services/timetable-service";

export class TrackerService {
  /**
   * Fetch tracker data by token number, visit number, phone number, or patient name.
   * Strictly matches the query and NEVER falls back to a random token.
   */
  static async getTrackerByQuery(query: string) {
    const raw = query.trim();
    if (!raw) {
      throw AppError.validation("Please enter a token number, visit ID, or phone number.");
    }

    const clean = raw.toUpperCase();

    // Shared includes for visit queries
    const visitTokenIncludes = {
      tokens: {
        include: {
          department: true,
          counter: true,
          waitEstimate: true,
        },
        orderBy: { createdAt: "asc" as const },
      },
    };

    // Pick the best active token from a visit's token list
    const pickToken = (tokens: any[]) =>
      tokens.find(
        (t) =>
          t.state === TokenState.WAITING ||
          t.state === TokenState.CALLED ||
          t.state === TokenState.IN_SERVICE
      ) || tokens[tokens.length - 1];

    let resolvedVisit: any = null;
    let resolvedToken: any = null;

    // 1. Match EXACT token number (e.g. "C-001") — strict, no partial
    const tokenRow = await prisma.token.findFirst({
      where: { number: clean },
      include: {
        visit: { include: visitTokenIncludes },
        department: true,
        counter: true,
        waitEstimate: true,
      },
    });
    if (tokenRow?.visit) {
      resolvedVisit = tokenRow.visit;
      resolvedToken = tokenRow;
    }

    // 2. Match by Visit Number (e.g. "V-000006" or short "V-6")
    if (!resolvedVisit) {
      const visitRow = await prisma.visit.findFirst({
        where: {
          OR: [
            { visitNumber: clean },
            { visitNumber: { startsWith: `V-${raw.replace(/^V-0*/i, "")}` } },
          ],
        },
        include: visitTokenIncludes,
      });
      if (visitRow && visitRow.tokens.length > 0) {
        resolvedVisit = visitRow;
        resolvedToken = pickToken(visitRow.tokens);
      }
    }

    // 3. Match by exact Phone Number (must be 8+ digits to avoid accidental matches)
    if (!resolvedVisit && /^\d{8,}$/.test(raw)) {
      const visitRow = await prisma.visit.findFirst({
        where: { patientPhone: raw },
        orderBy: { createdAt: "desc" },
        include: visitTokenIncludes,
      });
      if (visitRow && visitRow.tokens.length > 0) {
        resolvedVisit = visitRow;
        resolvedToken = pickToken(visitRow.tokens);
      }
    }

    // 4. Match by Patient Name (3+ letters required to avoid accidental matches)
    if (!resolvedVisit && raw.length >= 3 && /[a-zA-Z]/.test(raw)) {
      const visitRow = await prisma.visit.findFirst({
        where: { patientName: { contains: raw, mode: "insensitive" } },
        orderBy: { createdAt: "desc" },
        include: visitTokenIncludes,
      });
      if (visitRow && visitRow.tokens.length > 0) {
        resolvedVisit = visitRow;
        resolvedToken = pickToken(visitRow.tokens);
      }
    }

    // 5. Nothing matched — strict NOT FOUND, never fall back to arbitrary token
    if (!resolvedVisit || !resolvedToken) {
      throw AppError.notFound(
        `No active queue token found matching "${raw}". Please check your token number, visit ID, or registered phone number.`
      );
    }

    return this.buildTrackerResponse(resolvedVisit, resolvedToken);
  }

  /**
   * Fetch public tracker data by raw link token.
   */
  static async getTrackerData(rawLinkToken: string) {
    return memoryCache.getOrSet(`tracker:${rawLinkToken}`, 2, async () => {
      const { hashTrackerLink } = await import("@/lib/auth/tracker-link");
      const linkHash = hashTrackerLink(rawLinkToken);

      const visit = await prisma.visit.findUnique({
        where: { trackerLinkHash: linkHash },
        include: {
          tokens: {
            include: {
              department: true,
              counter: true,
              waitEstimate: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!visit) {
        throw AppError.notFound("Tracker link not found");
      }

      const now = new Date();
      if (visit.trackerLinkExpiresAt < now) {
        throw new AppError("Tracker link has expired", "NOT_FOUND", 410);
      }

      const activeToken =
        visit.tokens.find(
          (t) =>
            t.state === TokenState.WAITING ||
            t.state === TokenState.CALLED ||
            t.state === TokenState.IN_SERVICE
        ) || visit.tokens[visit.tokens.length - 1];

      if (!activeToken) {
        throw AppError.notFound("No active token found for visit");
      }

      return this.buildTrackerResponse(visit, activeToken);
    });
  }

  private static async buildTrackerResponse(visit: any, activeToken: any) {
    let patientsAhead = 0;
    // Parse patient's requested specialty from visit.treatmentReason
    const reason = (visit.treatmentReason || "").toLowerCase();
    let specialtyKeyword = "";
    let specialtyVisitFilter: any = undefined;

    if (reason.includes("cardio") || reason.includes("heart")) {
      specialtyKeyword = "Cardiology";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "cardio", mode: "insensitive" } }, { treatmentReason: { contains: "heart", mode: "insensitive" } }] };
    } else if (reason.includes("ortho") || reason.includes("bone") || reason.includes("joint")) {
      specialtyKeyword = "Orthopedics";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "ortho", mode: "insensitive" } }, { treatmentReason: { contains: "bone", mode: "insensitive" } }, { treatmentReason: { contains: "joint", mode: "insensitive" } }] };
    } else if (reason.includes("pediatric") || reason.includes("child")) {
      specialtyKeyword = "Pediatrics";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "pediatric", mode: "insensitive" } }, { treatmentReason: { contains: "child", mode: "insensitive" } }] };
    } else if (reason.includes("derma") || reason.includes("skin") || reason.includes("allergy")) {
      specialtyKeyword = "Dermatology";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "derma", mode: "insensitive" } }, { treatmentReason: { contains: "skin", mode: "insensitive" } }, { treatmentReason: { contains: "allergy", mode: "insensitive" } }] };
    } else if (reason.includes("general") || reason.includes("physician")) {
      specialtyKeyword = "General Medicine";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "general", mode: "insensitive" } }, { treatmentReason: { contains: "physician", mode: "insensitive" } }] };
    } else if (reason.includes("cbc") || reason.includes("blood count")) {
      specialtyKeyword = "Complete Blood Count";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "cbc", mode: "insensitive" } }, { treatmentReason: { contains: "blood count", mode: "insensitive" } }] };
    } else if (reason.includes("lipid") || reason.includes("cholesterol")) {
      specialtyKeyword = "Lipid Profile";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "lipid", mode: "insensitive" } }, { treatmentReason: { contains: "cholesterol", mode: "insensitive" } }] };
    } else if (reason.includes("glucose") || reason.includes("hba1c") || reason.includes("diabetes")) {
      specialtyKeyword = "Blood Glucose";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "glucose", mode: "insensitive" } }, { treatmentReason: { contains: "hba1c", mode: "insensitive" } }, { treatmentReason: { contains: "diabetes", mode: "insensitive" } }] };
    } else if (reason.includes("lft") || reason.includes("kft") || reason.includes("liver") || reason.includes("kidney")) {
      specialtyKeyword = "Liver & Kidney";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "lft", mode: "insensitive" } }, { treatmentReason: { contains: "kft", mode: "insensitive" } }, { treatmentReason: { contains: "liver", mode: "insensitive" } }, { treatmentReason: { contains: "kidney", mode: "insensitive" } }] };
    } else if (reason.includes("thyroid") || reason.includes("tsh")) {
      specialtyKeyword = "Thyroid Profile";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "thyroid", mode: "insensitive" } }, { treatmentReason: { contains: "tsh", mode: "insensitive" } }] };
    } else if (reason.includes("urine")) {
      specialtyKeyword = "Urine Routine";
      specialtyVisitFilter = { OR: [{ treatmentReason: { contains: "urine", mode: "insensitive" } }] };
    }

    if (activeToken.state === TokenState.WAITING) {
      patientsAhead = await prisma.token.count({
        where: {
          departmentId: activeToken.departmentId,
          state: TokenState.WAITING,
          createdAt: { lt: activeToken.createdAt },
          ...(specialtyVisitFilter ? { visit: specialtyVisitFilter } : {}),
        },
      });
    }

    // Resolve Attending Doctor:
    // 1. Explicitly assigned on token
    // 2. Doctor assigned to the counter
    // 3. Or the specific specialist matching the patient's chosen treatmentReason
    let doctorName = activeToken.assignedDoctorName || activeToken.counter?.doctorName;
    let doctorSpecialty = activeToken.counter?.specialty;

    if (!doctorName && specialtyKeyword) {
      const specialistCounter = await prisma.counter.findFirst({
        where: {
          departmentId: activeToken.departmentId,
          specialty: { contains: specialtyKeyword, mode: "insensitive" },
          status: "OPEN",
          onEmergencyLeave: false,
        },
        orderBy: { label: "asc" },
      });

      if (specialistCounter?.doctorName) {
        doctorName = specialistCounter.doctorName;
        doctorSpecialty = specialistCounter.specialty;
      }
    }

    if (!doctorName) {
      // Fallback for non-specialist departments (Lab, Registration, Pharmacy)
      const openCounter = await prisma.counter.findFirst({
        where: {
          departmentId: activeToken.departmentId,
          status: "OPEN",
          doctorAvailable: true,
          onEmergencyLeave: false,
        },
        orderBy: { label: "asc" },
      });

      if (openCounter?.doctorName) {
        doctorName = openCounter.doctorName;
        doctorSpecialty = openCounter.specialty || "Clinical Practice";
      } else {
        const anyCounter = await prisma.counter.findFirst({
          where: { departmentId: activeToken.departmentId },
          orderBy: { label: "asc" },
        });
        doctorName = anyCounter?.doctorName || "Duty Clinician";
        doctorSpecialty = anyCounter?.specialty || "Clinical Practice";
      }
    }

    const counterOnEmergencyLeave = activeToken.counter?.onEmergencyLeave || false;

    // Retrieve Paired Doctor Timetable & 3+ Capacity Overflow Scheduling
    let pairedTimetable = null;
    try {
      if (specialtyKeyword) {
        pairedTimetable = await TimetableService.getSpecialtyTimetable(
          activeToken.departmentId,
          specialtyKeyword,
          specialtyVisitFilter
        );
      }
    } catch (e) {
      console.warn("Could not calculate paired timetable:", e);
    }

    // Dynamic Turn Time Resolution:
    // Check if patient has a specific scheduled slot in the smart timetable
    let estimatedTurnTime: string | null = null;
    let estimatedTurnMinutes: number | null = null;
    let scheduledDoctorName = doctorName;
    let isAssignedSecondaryOverflow = false;

    if (pairedTimetable) {
      const leadSlot = pairedTimetable.leadDoctor?.timetable.find((s) => s.tokenId === activeToken.id);
      const secondarySlot = pairedTimetable.secondaryDoctor?.timetable.find((s) => s.tokenId === activeToken.id);

      if (secondarySlot) {
        estimatedTurnTime = secondarySlot.scheduledTime;
        estimatedTurnMinutes = secondarySlot.estimatedMinutesFromNow;
        scheduledDoctorName = secondarySlot.doctorName;
        isAssignedSecondaryOverflow = secondarySlot.isOverflow;
      } else if (leadSlot) {
        estimatedTurnTime = leadSlot.scheduledTime;
        estimatedTurnMinutes = leadSlot.estimatedMinutesFromNow;
        scheduledDoctorName = leadSlot.doctorName;
      }
    }

    if (!estimatedTurnTime && activeToken.state === TokenState.WAITING) {
      const perPatientDuration = 12; // average consultation duration in minutes
      estimatedTurnMinutes = Math.max(5, (patientsAhead + 1) * perPatientDuration);

      const targetDate = new Date(Date.now() + estimatedTurnMinutes * 60 * 1000);
      estimatedTurnTime = targetDate.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    }

    // Live department queue board filtered to this patient's specialty line
    const [servingTokens, waitingTokens, completedTokens] = await Promise.all([
      prisma.token.findMany({
        where: {
          departmentId: activeToken.departmentId,
          state: { in: [TokenState.CALLED, TokenState.IN_SERVICE] },
          ...(specialtyVisitFilter ? { visit: specialtyVisitFilter } : {}),
        },
        include: { counter: true },
        orderBy: { calledAt: "desc" },
        take: 3,
      }),
      prisma.token.findMany({
        where: {
          departmentId: activeToken.departmentId,
          state: TokenState.WAITING,
          ...(specialtyVisitFilter ? { visit: specialtyVisitFilter } : {}),
        },
        orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
        take: 6,
      }),
      prisma.token.findMany({
        where: {
          departmentId: activeToken.departmentId,
          state: TokenState.COMPLETED,
          ...(specialtyVisitFilter ? { visit: specialtyVisitFilter } : {}),
        },
        include: { counter: true },
        orderBy: { completedAt: "desc" },
        take: 4,
      }),
    ]);

    const stages = visit.tokens.map((t: any) => ({
      tokenId: t.id,
      departmentCode: t.department.code,
      departmentName: t.department.name,
      tokenNumber: t.number,
      state: t.state,
      counter: t.counter?.label || null,
      doctorName: t.assignedDoctorName || t.counter?.doctorName || doctorName,
      treatmentNotes: t.treatmentNotes || null,
      createdAt: t.createdAt,
      calledAt: t.calledAt,
      completedAt: t.completedAt,
    }));

    return {
      visit: {
        id: visit.id,
        visitNumber: visit.visitNumber,
        status: visit.status,
        patientName: visit.patientName,
        patientPhone: visit.patientPhone,
        treatmentReason: visit.treatmentReason || "General Clinical Consultation",
        expiresAt: visit.trackerLinkExpiresAt,
      },
      currentToken: {
        id: activeToken.id,
        number: activeToken.number,
        state: activeToken.state,
        departmentName: activeToken.department.name,
        departmentCode: activeToken.department.code,
        counterLabel: activeToken.counter?.label || null,
        assignedDoctorName: scheduledDoctorName,
        doctorSpecialty: doctorSpecialty || "General Medicine",
        counterOnEmergencyLeave,
        treatmentNotes: activeToken.treatmentNotes || null,
        patientsAhead,
        estimatedTurnTime,
        estimatedTurnMinutes,
        isAssignedSecondaryOverflow,
      },
      pairedTimetable,
      estimate: {
        minutes: (activeToken.waitEstimate?.minutes && activeToken.waitEstimate.minutes > 0)
          ? activeToken.waitEstimate.minutes
          : (estimatedTurnMinutes ?? Math.max(5, (patientsAhead + 1) * 12)),
        status: (activeToken.waitEstimate?.status && activeToken.waitEstimate.status !== WaitEstimateStatus.UNAVAILABLE)
          ? activeToken.waitEstimate.status
          : (activeToken.state === TokenState.WAITING ? WaitEstimateStatus.OK : WaitEstimateStatus.UNAVAILABLE),
        computedAt: activeToken.waitEstimate?.computedAt ?? activeToken.createdAt,
        stale: activeToken.waitEstimate?.stale ?? false,
      },
      queueBoard: {
        serving: servingTokens.map((t) => ({
          tokenId: t.id,
          number: t.number,
          counterLabel: t.counter?.label || "Desk",
          state: t.state,
        })),
        waiting: waitingTokens.map((t, idx) => ({
          tokenId: t.id,
          number: t.number,
          position: idx + 1,
          isCurrentPatient: t.id === activeToken.id,
        })),
        completed: completedTokens.map((t) => ({
          tokenId: t.id,
          number: t.number,
          counterLabel: t.counter?.label || null,
          completedAt: t.completedAt,
        })),
      },
      timeline: stages,
    };
  }
}
