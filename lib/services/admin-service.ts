import { prisma } from "@/lib/db";
import { TokenState, DepartmentCode } from "@/lib/generated/client";
import { calculateWaitEstimates } from "@/lib/wait/engine";
import { Clock, defaultClock } from "@/lib/time/clock";
import { memoryCache } from "@/lib/cache";

export class AdminService {
  /**
   * FR-16: Admin dashboard overview metrics per department.
   * Cached for 2 seconds to absorb concurrent/polling hits.
   */
  static async getDashboardOverview() {
    return memoryCache.getOrSet("admin:dashboard", 2, async () => {
      const departments = await prisma.department.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
          counters: true,
          tokens: {
            where: {
              state: { in: [TokenState.WAITING, TokenState.IN_SERVICE, TokenState.CALLED] },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      const now = new Date();

      return departments.map((dept) => {
        const waitingTokens = dept.tokens.filter((t) => t.state === TokenState.WAITING);
        const inServiceTokens = dept.tokens.filter((t) => t.state === TokenState.IN_SERVICE);
        const openCounters = dept.counters.filter((c) => c.status === "OPEN" && c.doctorAvailable);

        // Oldest wait in minutes
        let oldestWaitMinutes = 0;
        if (waitingTokens.length > 0 && waitingTokens[0]?.createdAt) {
          oldestWaitMinutes = Math.max(
            0,
            Math.round((now.getTime() - waitingTokens[0].createdAt.getTime()) / (60 * 1000))
          );
        }

        // Congestion flag: waiting count > 2 * openCounters.length
        const capacity = Math.max(1, openCounters.length);
        const isCongested = waitingTokens.length >= capacity * 3;

        let congestionReason: string | null = null;
        if (openCounters.length === 0 && waitingTokens.length > 0) {
          congestionReason = "No open counters available";
        } else if (isCongested) {
          congestionReason = `High queue load (${waitingTokens.length} waiting for ${openCounters.length} open counters)`;
        }

        return {
          id: dept.id,
          code: dept.code,
          name: dept.name,
          sortOrder: dept.sortOrder,
          defaultServiceMinutes: dept.defaultServiceMinutes,
          waitingCount: waitingTokens.length,
          inServiceCount: inServiceTokens.length,
          oldestWaitMinutes,
          openCountersCount: openCounters.length,
          totalCountersCount: dept.counters.length,
          isCongested,
          congestionReason,
          counters: dept.counters.map((c) => ({
            id: c.id,
            label: c.label,
            status: c.status,
            doctorName: c.doctorName,
            doctorAvailable: c.doctorAvailable,
          })),
        };
      });
    });
  }

  /**
   * FR-17: What-If simulation preview.
   * Parallelized with Promise.all for maximum responsiveness.
   */
  static async simulateWhatIf(
    departmentId: string,
    counterIdToOpen: string,
    clock: Clock = defaultClock
  ) {
    const [department, completedTokens, activeTokens, waitingTokens] = await Promise.all([
      prisma.department.findUniqueOrThrow({
        where: { id: departmentId },
        include: { counters: true },
      }),
      prisma.token.findMany({
        where: {
          departmentId,
          state: TokenState.COMPLETED,
          startedAt: { not: null },
          completedAt: { not: null },
        },
        orderBy: { completedAt: "desc" },
        take: 30,
      }),
      prisma.token.findMany({
        where: {
          departmentId,
          state: TokenState.IN_SERVICE,
          counterId: { not: null },
        },
        select: { counterId: true, startedAt: true },
      }),
      prisma.token.findMany({
        where: { departmentId, state: TokenState.WAITING },
        orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
      }),
    ]);

    const durations = completedTokens.map((t) => {
      const diff = (t.completedAt!.getTime() - t.startedAt!.getTime()) / (60 * 1000);
      return Math.max(1, Math.round(diff));
    });

    const activeMap = new Map<string, Date>();
    for (const at of activeTokens) {
      if (at.counterId && at.startedAt) activeMap.set(at.counterId, at.startedAt);
    }

    // Baseline calculation (BEFORE)
    const beforeCounters = department.counters.map((c) => ({
      id: c.id,
      isOpen: c.status === "OPEN",
      doctorAvailable: c.doctorAvailable,
      activeTokenStartedAt: activeMap.get(c.id) || null,
    }));

    const beforeResult = calculateWaitEstimates({
      departmentDefaultMinutes: department.defaultServiceMinutes,
      recentCompletedDurationsMinutes: durations,
      counters: beforeCounters,
      waitingTokens,
      clock,
    });

    // Simulated calculation (AFTER): specified counter is opened and doctor available
    const afterCounters = department.counters.map((c) => ({
      id: c.id,
      isOpen: c.id === counterIdToOpen ? true : c.status === "OPEN",
      doctorAvailable: c.id === counterIdToOpen ? true : c.doctorAvailable,
      activeTokenStartedAt: c.id === counterIdToOpen ? null : activeMap.get(c.id) || null,
    }));

    const afterResult = calculateWaitEstimates({
      departmentDefaultMinutes: department.defaultServiceMinutes,
      recentCompletedDurationsMinutes: durations,
      counters: afterCounters,
      waitingTokens,
      clock,
    });

    const beforeMap = new Map(beforeResult.estimates.map((e) => [e.tokenId, e.minutes]));
    const afterMap = new Map(afterResult.estimates.map((e) => [e.tokenId, e.minutes]));

    const comparison = waitingTokens.map((t) => {
      const beforeMinutes = beforeMap.get(t.id) ?? null;
      const afterMinutes = afterMap.get(t.id) ?? null;
      const deltaMinutes =
        beforeMinutes !== null && afterMinutes !== null ? afterMinutes - beforeMinutes : null;
      return {
        tokenId: t.id,
        tokenNumber: t.number,
        beforeMinutes,
        afterMinutes,
        deltaMinutes,
      };
    });

    return {
      departmentId,
      counterId: counterIdToOpen,
      baselineMinutes: beforeResult.baselineMinutes,
      affectedTokensCount: comparison.length,
      comparison,
    };
  }

  /**
   * FR-19 to FR-23: Patient Flow Insights & Analytics.
   * Executes all 3 analytical queries in PARALLEL via Promise.all.
   */
  static async getFlowAnalytics(windowHours = 24) {
    return memoryCache.getOrSet(`admin:flow:${windowHours}`, 3, async () => {
      const windowStart = new Date(Date.now() - windowHours * 60 * 60 * 1000);

      // Execute all 3 database queries concurrently!
      const [activeTokens, completedTokens, transferAuditEvents] = await Promise.all([
        prisma.token.findMany({
          where: {
            state: { in: [TokenState.WAITING, TokenState.CALLED, TokenState.IN_SERVICE] },
          },
          include: {
            department: true,
            visit: true,
          },
        }),
        prisma.token.findMany({
          where: {
            state: TokenState.COMPLETED,
            startedAt: { gte: windowStart },
            completedAt: { not: null },
          },
          include: { department: true },
        }),
        prisma.auditEvent.findMany({
          where: {
            action: "TOKEN_TRANSFERRED",
            at: { gte: windowStart },
          },
          include: { department: true },
        }),
      ]);

      const servicePointDistribution: Record<string, { waiting: number; inService: number; departmentName: string }> = {
        R: { waiting: 0, inService: 0, departmentName: "Registration" },
        C: { waiting: 0, inService: 0, departmentName: "Consultation" },
        L: { waiting: 0, inService: 0, departmentName: "Laboratory" },
        P: { waiting: 0, inService: 0, departmentName: "Pharmacy" },
        K: { waiting: 0, inService: 0, departmentName: "Checkout" },
      };

      for (const t of activeTokens) {
        const code = t.department.code;
        const entry = servicePointDistribution[code];
        if (entry) {
          if (t.state === TokenState.WAITING) {
            entry.waiting += 1;
          } else {
            entry.inService += 1;
          }
        }
      }

      // Processing-time duration by department & hour of day
      const processingByHour: Record<number, { hour: number; avgMinutes: number; count: number }> = {};
      for (let h = 0; h < 24; h++) {
        processingByHour[h] = { hour: h, avgMinutes: 0, count: 0 };
      }

      const durationSumByHour: Record<number, number> = {};
      for (const ct of completedTokens) {
        if (ct.startedAt && ct.completedAt) {
          const hour = ct.startedAt.getHours();
          const dur = (ct.completedAt.getTime() - ct.startedAt.getTime()) / (60 * 1000);
          durationSumByHour[hour] = (durationSumByHour[hour] || 0) + dur;
          const entry = processingByHour[hour];
          if (entry) entry.count += 1;
        }
      }

      for (let h = 0; h < 24; h++) {
        const entry = processingByHour[h]!;
        if (entry.count > 0) {
          entry.avgMinutes = Math.round((durationSumByHour[h] || 0) / entry.count);
        }
      }

      // Flow Transitions (Stage movement counts)
      const transitionCounts: Record<string, number> = {};
      for (const ev of transferAuditEvents) {
        const fromDept = ev.department?.code || "R";
        const meta = ev.metadata as { targetDepartmentId?: string } | null;
        const toDept = meta?.targetDepartmentId ? "Next" : "Next";
        const key = `${fromDept} → ${toDept}`;
        transitionCounts[key] = (transitionCounts[key] || 0) + 1;
      }

      return {
        windowHours,
        servicePointDistribution,
        processingByHour: Object.values(processingByHour),
        transitions: Object.entries(transitionCounts).map(([transition, count]) => ({
          transition,
          count,
        })),
        totalActivePatients: activeTokens.length,
      };
    });
  }
}
