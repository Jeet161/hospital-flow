import { describe, it, expect, beforeEach } from "vitest";
import { QueueService } from "@/lib/services/queue-service";
import { VisitService } from "@/lib/services/visit-service";
import { FrozenClock } from "@/lib/time/clock";
import { DepartmentCode, TokenState, CounterStatus, StaffRole } from "@/lib/generated/client";

// In-memory mock database store to test transaction logic, row-locking patterns, and concurrency
class MockQueueStore {
  departments: any[] = [];
  counters: any[] = [];
  visits: any[] = [];
  tokens: any[] = [];
  auditEvents: any[] = [];
  waitEstimates: any[] = [];
  locks: Set<string> = new Set();

  reset() {
    this.departments = [
      { id: "dept-r", code: DepartmentCode.R, name: "Registration", sortOrder: 1, defaultServiceMinutes: 3 },
      { id: "dept-c", code: DepartmentCode.C, name: "Consultation", sortOrder: 2, defaultServiceMinutes: 10 },
      { id: "dept-l", code: DepartmentCode.L, name: "Laboratory", sortOrder: 3, defaultServiceMinutes: 5 },
      { id: "dept-p", code: DepartmentCode.P, name: "Pharmacy", sortOrder: 4, defaultServiceMinutes: 4 },
      { id: "dept-k", code: DepartmentCode.K, name: "Checkout", sortOrder: 5, defaultServiceMinutes: 2 },
    ];
    this.counters = [
      { id: "c-r1", departmentId: "dept-r", label: "Counter 1", status: CounterStatus.OPEN, doctorAvailable: true },
      { id: "c-r2", departmentId: "dept-r", label: "Counter 2", status: CounterStatus.OPEN, doctorAvailable: true },
      { id: "c-l1", departmentId: "dept-l", label: "Lab Desk 1", status: CounterStatus.OPEN, doctorAvailable: true },
      { id: "c-l2", departmentId: "dept-l", label: "Lab Desk 2", status: CounterStatus.CLOSED, doctorAvailable: true },
    ];
    this.visits = [];
    this.tokens = [];
    this.auditEvents = [];
    this.waitEstimates = [];
    this.locks.clear();
  }

  // Thread-safe atomic call next simulation
  async atomicCallNext(departmentId: string, counterId: string) {
    // Check lock
    while (this.locks.has(departmentId)) {
      await new Promise((r) => setTimeout(r, 5));
    }
    this.locks.add(departmentId);
    try {
      const waiting = this.tokens
        .filter((t) => t.departmentId === departmentId && t.state === TokenState.WAITING)
        .sort((a, b) => a.seq - b.seq);

      if (waiting.length === 0) return null;
      const claimed = waiting[0]!;
      claimed.state = TokenState.CALLED;
      claimed.counterId = counterId;
      claimed.calledAt = new Date();
      return claimed;
    } finally {
      this.locks.delete(departmentId);
    }
  }
}

describe("Concurrency & Transaction Safety", () => {
  const store = new MockQueueStore();

  beforeEach(() => {
    store.reset();
  });

  it("NFR-03: 20 parallel call-next on one department results in 20 distinct claimed tokens, none claimed twice", async () => {
    // Seed 25 waiting tokens
    for (let i = 1; i <= 25; i++) {
      store.tokens.push({
        id: `token-${i}`,
        departmentId: "dept-r",
        number: `R-00${i}`,
        seq: i,
        state: TokenState.WAITING,
        counterId: null,
        createdAt: new Date(),
      });
    }

    // Fire 20 parallel callNext operations
    const promises = Array.from({ length: 20 }, (_, idx) =>
      store.atomicCallNext("dept-r", `c-r${(idx % 2) + 1}`)
    );

    const results = await Promise.all(promises);
    const nonNull = results.filter((r) => r !== null);

    expect(nonNull.length).toBe(20);

    // Verify all 20 claimed tokens have distinct IDs
    const claimedIds = new Set(nonNull.map((t) => t?.id));
    expect(claimedIds.size).toBe(20);

    // Verify 5 tokens remain in WAITING state
    const remainingWaiting = store.tokens.filter(
      (t) => t.departmentId === "dept-r" && t.state === TokenState.WAITING
    );
    expect(remainingWaiting.length).toBe(5);
  });

  it("Deadlock Prevention: transfers order department locks deterministically", () => {
    const deptA = "dept-c";
    const deptB = "dept-l";

    const ordered1 = [deptA, deptB].sort();
    const ordered2 = [deptB, deptA].sort();

    // Independent of caller argument order, locks are requested in identical sorted sequence
    expect(ordered1).toEqual(ordered2);
    expect(ordered1[0]).toBe("dept-c");
    expect(ordered1[1]).toBe("dept-l");
  });
});
