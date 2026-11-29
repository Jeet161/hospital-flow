import { prisma } from "@/lib/db";
import { TokenState } from "@/lib/generated/client";

export interface ScheduledPatientSlot {
  tokenId: string;
  tokenNumber: string;
  patientName: string;
  doctorName: string;
  counterId: string;
  counterLabel: string;
  specialty: string;
  isLeadDoctor: boolean;
  isOverflow: boolean;
  scheduledTime: string; // e.g. "10:15 AM"
  estimatedMinutesFromNow: number;
  status: "CALLED" | "IN_SERVICE" | "WAITING";
}

export interface DoctorSchedule {
  counterId: string;
  counterLabel: string;
  doctorName: string;
  specialty: string;
  isLead: boolean;
  status: "OPEN" | "CLOSED";
  onEmergencyLeave: boolean;
  activePatient?: {
    tokenNumber: string;
    patientName: string;
    startedAt?: string | null;
  } | null;
  queueLength: number;
  timetable: ScheduledPatientSlot[];
}

export interface PairedDoctorTimetable {
  specialty: string;
  leadDoctor: DoctorSchedule | null;
  secondaryDoctor: DoctorSchedule | null;
  totalWaiting: number;
  overflowThreshold: number; // 3 patients
  isOverflowActive: boolean;
}

export class TimetableService {
  /**
   * Capacity Threshold:
   * Up to 3 patients in queue -> Lead doctor handles all (1st, 2nd, 3rd).
   * 4th patient onwards (> 3) -> Automatically routed / shared with Secondary doctor.
   */
  static OVERFLOW_CAPACITY = 3;
  static AVG_CONSULTATION_MINUTES = 12;

  /**
   * Helper to identify if a counter is Lead or Secondary
   */
  static isLeadCounter(label: string): boolean {
    return label.toLowerCase().includes("lead") || !label.toLowerCase().includes("secondary");
  }

  /**
   * Derive Prisma visit filter matching the requested specialty to isolate tokens.
   */
  static getSpecialtyVisitFilter(spec: string): any {
    const s = spec.toLowerCase();
    if (s.includes("cardio") || s.includes("heart")) {
      return { OR: [{ treatmentReason: { contains: "cardio", mode: "insensitive" } }, { treatmentReason: { contains: "heart", mode: "insensitive" } }] };
    }
    if (s.includes("ortho") || s.includes("bone") || s.includes("joint")) {
      return { OR: [{ treatmentReason: { contains: "ortho", mode: "insensitive" } }, { treatmentReason: { contains: "bone", mode: "insensitive" } }, { treatmentReason: { contains: "joint", mode: "insensitive" } }] };
    }
    if (s.includes("pediatric") || s.includes("child")) {
      return { OR: [{ treatmentReason: { contains: "pediatric", mode: "insensitive" } }, { treatmentReason: { contains: "child", mode: "insensitive" } }] };
    }
    if (s.includes("derma") || s.includes("skin") || s.includes("allergy")) {
      return { OR: [{ treatmentReason: { contains: "derma", mode: "insensitive" } }, { treatmentReason: { contains: "skin", mode: "insensitive" } }, { treatmentReason: { contains: "allergy", mode: "insensitive" } }] };
    }
    if (s.includes("general") || s.includes("physician")) {
      return { OR: [{ treatmentReason: { contains: "general", mode: "insensitive" } }, { treatmentReason: { contains: "physician", mode: "insensitive" } }] };
    }
    if (s.includes("cbc") || s.includes("blood count")) {
      return { OR: [{ treatmentReason: { contains: "cbc", mode: "insensitive" } }, { treatmentReason: { contains: "blood count", mode: "insensitive" } }] };
    }
    if (s.includes("lipid") || s.includes("cholesterol")) {
      return { OR: [{ treatmentReason: { contains: "lipid", mode: "insensitive" } }, { treatmentReason: { contains: "cholesterol", mode: "insensitive" } }] };
    }
    if (s.includes("glucose") || s.includes("hba1c") || s.includes("diabetes")) {
      return { OR: [{ treatmentReason: { contains: "glucose", mode: "insensitive" } }, { treatmentReason: { contains: "hba1c", mode: "insensitive" } }, { treatmentReason: { contains: "diabetes", mode: "insensitive" } }] };
    }
    if (s.includes("lft") || s.includes("kft") || s.includes("liver") || s.includes("kidney")) {
      return { OR: [{ treatmentReason: { contains: "lft", mode: "insensitive" } }, { treatmentReason: { contains: "kft", mode: "insensitive" } }, { treatmentReason: { contains: "liver", mode: "insensitive" } }, { treatmentReason: { contains: "kidney", mode: "insensitive" } }] };
    }
    if (s.includes("thyroid") || s.includes("tsh")) {
      return { OR: [{ treatmentReason: { contains: "thyroid", mode: "insensitive" } }, { treatmentReason: { contains: "tsh", mode: "insensitive" } }] };
    }
    if (s.includes("urine")) {
      return { OR: [{ treatmentReason: { contains: "urine", mode: "insensitive" } }] };
    }
    const firstPart = s.split("(")[0] ?? "";
    const clean = (firstPart.split("/")[0] ?? "").trim();
    return clean ? { treatmentReason: { contains: clean, mode: "insensitive" } } : undefined;
  }

  /**
   * Get the paired doctor counters for a given specialty in a department.
   */
  static async getPairedDoctors(departmentId: string, specialtyKeyword: string) {
    const counters = await prisma.counter.findMany({
      where: {
        departmentId,
        specialty: { contains: specialtyKeyword, mode: "insensitive" },
      },
      orderBy: { label: "asc" },
    });

    let lead = counters.find((c) => this.isLeadCounter(c.label)) || counters[0] || null;
    let secondary = counters.find((c) => !this.isLeadCounter(c.label)) || counters[1] || null;

    // If both have same designation, designate first as Lead and second as Secondary
    if (counters.length >= 2 && lead?.id === secondary?.id) {
      lead = counters[0] ?? null;
      secondary = counters[1] ?? null;
    }

    return { lead, secondary, allCounters: counters };
  }

  /**
   * Build smart timetable schedule for a given specialty.
   * If Lead has an emergency: ALL patients automatically transfer to Secondary doctor.
   * If Lead is normal:
   *   - Slots 1, 2, 3 -> Lead Doctor (First 3 patients)
   *   - Slots 4, 5, 6... (> 3 patients) -> Secondary Doctor (Overflow Activation)
   * Timetable recalculates exact chronological arrival and estimated call times!
   */
  static async getSpecialtyTimetable(
    departmentId: string,
    specialtyKeyword: string,
    specialtyVisitFilter?: any
  ): Promise<PairedDoctorTimetable> {
    const { lead, secondary } = await this.getPairedDoctors(departmentId, specialtyKeyword);
    const effectiveFilter = specialtyVisitFilter ?? this.getSpecialtyVisitFilter(specialtyKeyword);

    // Fetch all active and waiting tokens for this specialty in arrival order
    const [activeTokens, waitingTokens] = await Promise.all([
      prisma.token.findMany({
        where: {
          departmentId,
          state: { in: [TokenState.CALLED, TokenState.IN_SERVICE] },
          ...(effectiveFilter ? { visit: effectiveFilter } : {}),
        },
        include: { counter: true, visit: true },
        orderBy: { calledAt: "asc" },
      }),
      prisma.token.findMany({
        where: {
          departmentId,
          state: TokenState.WAITING,
          ...(effectiveFilter ? { visit: effectiveFilter } : {}),
        },
        include: { counter: true, visit: true },
        orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
      }),
    ]);

    const leadActive = activeTokens.find((t) => t.counterId === lead?.id);
    const secondaryActive = activeTokens.find((t) => t.counterId === secondary?.id);

    const isLeadEmergency = lead?.onEmergencyLeave || lead?.status === "CLOSED";
    const isSecondaryEmergency = secondary?.onEmergencyLeave || secondary?.status === "CLOSED";

    const leadTimetable: ScheduledPatientSlot[] = [];
    const secondaryTimetable: ScheduledPatientSlot[] = [];

    let leadMinutesOffset = leadActive ? 6 : 0; // if active patient, 6 mins remaining average
    let secondaryMinutesOffset = secondaryActive ? 6 : 0;

    const now = Date.now();

    // Distribute waiting patients according to the 3-patient overflow rule:
    waitingTokens.forEach((token, index) => {
      const patientName = token.visit?.patientName || `Patient #${token.number}`;
      let assignToSecondary = false;

      if (isLeadEmergency) {
        // Condition A: Lead doctor has an emergency -> 100% transfer to Secondary doctor
        assignToSecondary = true;
      } else if (isSecondaryEmergency) {
        // Condition B: Secondary doctor unavailable -> Lead doctor handles all
        assignToSecondary = false;
      } else {
        // Condition C: Normal paired operation:
        // First 3 waiting patients (index 0, 1, 2) stay with Lead Doctor.
        // 4th patient onwards (index >= 3) automatically routed to Secondary Doctor!
        if (index >= this.OVERFLOW_CAPACITY) {
          assignToSecondary = true;
        } else {
          assignToSecondary = false;
        }
      }

      if (assignToSecondary && secondary) {
        secondaryMinutesOffset += this.AVG_CONSULTATION_MINUTES;
        const targetDate = new Date(now + secondaryMinutesOffset * 60 * 1000);
        const timeStr = targetDate.toLocaleTimeString("en-IN", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });

        secondaryTimetable.push({
          tokenId: token.id,
          tokenNumber: token.number,
          patientName,
          doctorName: secondary.doctorName || "Secondary Specialist",
          counterId: secondary.id,
          counterLabel: secondary.label,
          specialty: secondary.specialty || specialtyKeyword,
          isLeadDoctor: false,
          isOverflow: !isLeadEmergency && index >= this.OVERFLOW_CAPACITY,
          scheduledTime: timeStr,
          estimatedMinutesFromNow: secondaryMinutesOffset,
          status: "WAITING",
        });
      } else if (lead) {
        leadMinutesOffset += this.AVG_CONSULTATION_MINUTES;
        const targetDate = new Date(now + leadMinutesOffset * 60 * 1000);
        const timeStr = targetDate.toLocaleTimeString("en-IN", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });

        leadTimetable.push({
          tokenId: token.id,
          tokenNumber: token.number,
          patientName,
          doctorName: lead.doctorName || "Lead Specialist",
          counterId: lead.id,
          counterLabel: lead.label,
          specialty: lead.specialty || specialtyKeyword,
          isLeadDoctor: true,
          isOverflow: false,
          scheduledTime: timeStr,
          estimatedMinutesFromNow: leadMinutesOffset,
          status: "WAITING",
        });
      }
    });

    const isOverflowActive = waitingTokens.length > this.OVERFLOW_CAPACITY && !isLeadEmergency && !isSecondaryEmergency;

    const leadSchedule: DoctorSchedule | null = lead
      ? {
          counterId: lead.id,
          counterLabel: lead.label,
          doctorName: lead.doctorName || "Lead Doctor",
          specialty: lead.specialty || specialtyKeyword,
          isLead: true,
          status: lead.status as any,
          onEmergencyLeave: lead.onEmergencyLeave,
          activePatient: leadActive
            ? {
                tokenNumber: leadActive.number,
                patientName: leadActive.visit?.patientName || `Patient #${leadActive.number}`,
                startedAt: leadActive.startedAt?.toISOString() || leadActive.calledAt?.toISOString(),
              }
            : null,
          queueLength: leadTimetable.length,
          timetable: leadTimetable,
        }
      : null;

    const secondarySchedule: DoctorSchedule | null = secondary
      ? {
          counterId: secondary.id,
          counterLabel: secondary.label,
          doctorName: secondary.doctorName || "Secondary Doctor",
          specialty: secondary.specialty || specialtyKeyword,
          isLead: false,
          status: secondary.status as any,
          onEmergencyLeave: secondary.onEmergencyLeave,
          activePatient: secondaryActive
            ? {
                tokenNumber: secondaryActive.number,
                patientName: secondaryActive.visit?.patientName || `Patient #${secondaryActive.number}`,
                startedAt: secondaryActive.startedAt?.toISOString() || secondaryActive.calledAt?.toISOString(),
              }
            : null,
          queueLength: secondaryTimetable.length,
          timetable: secondaryTimetable,
        }
      : null;

    return {
      specialty: specialtyKeyword,
      leadDoctor: leadSchedule,
      secondaryDoctor: secondarySchedule,
      totalWaiting: waitingTokens.length,
      overflowThreshold: this.OVERFLOW_CAPACITY,
      isOverflowActive,
    };
  }
}
