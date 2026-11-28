import { describe, it, expect } from "vitest";
import { calculateWaitEstimates } from "@/lib/wait/engine";
import { FrozenClock } from "@/lib/time/clock";
import { WaitEstimateStatus } from "@/lib/generated/client";

describe("Wait Engine Pure Calculation", () => {
  const baseTime = new Date("2026-11-28T10:00:00Z");

  it("calculates the worked example correctly: 1 counter (5 min left), 2 patients ahead, baseline 5 min -> 15 min; opening 1 idle counter -> 5 min", () => {
    const clock = new FrozenClock(baseTime);

    // Initial state:
    // Baseline = 5 minutes
    // 1 counter, serving active token started 0 minutes ago (so 5 min left)
    // 3 waiting tokens: token-1, token-2, and token-3 (the new patient, with 2 patients ahead)
    const initialInput = {
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5, 5, 5, 5, 5],
      counters: [
        {
          id: "counter-1",
          isOpen: true,
          doctorAvailable: true,
          activeTokenStartedAt: baseTime, // 5 - 0 = 5 min remaining
        },
      ],
      waitingTokens: [
        { id: "token-1", seq: 1, createdAt: baseTime },
        { id: "token-2", seq: 2, createdAt: baseTime },
        { id: "token-3", seq: 3, createdAt: baseTime }, // New patient
      ],
      clock,
    };

    const initialResult = calculateWaitEstimates(initialInput);
    expect(initialResult.baselineMinutes).toBe(5);

    // token-1 wait = 5 min
    // token-2 wait = 5 + 5 = 10 min
    // token-3 wait = 5 + 2*5 = 15 min
    expect(initialResult.estimates).toEqual([
      { tokenId: "token-1", minutes: 5, status: WaitEstimateStatus.OK },
      { tokenId: "token-2", minutes: 10, status: WaitEstimateStatus.OK },
      { tokenId: "token-3", minutes: 15, status: WaitEstimateStatus.OK },
    ]);

    // Now: Open one idle counter (counter-2)
    const withSecondCounterInput = {
      ...initialInput,
      counters: [
        {
          id: "counter-1",
          isOpen: true,
          doctorAvailable: true,
          activeTokenStartedAt: baseTime, // 5 min left
        },
        {
          id: "counter-2",
          isOpen: true,
          doctorAvailable: true,
          activeTokenStartedAt: null, // Idle: free at 0 min
        },
      ],
    };

    const secondResult = calculateWaitEstimates(withSecondCounterInput);

    // Scheduling:
    // counter-1 freeAt = 5, counter-2 freeAt = 0
    // token-1 assigned to counter-2 (freeAt 0 -> estimate 0 min wait, counter-2 freeAt becomes 0 + 5 = 5)
    // token-2 assigned to counter-1 (freeAt 5 -> estimate 5 min wait, counter-1 freeAt becomes 5 + 5 = 10)
    // token-3 assigned to counter-2 (freeAt 5 -> estimate 5 min wait, counter-2 freeAt becomes 5 + 5 = 10)
    expect(secondResult.estimates.find((e) => e.tokenId === "token-3")?.minutes).toBe(5);
  });

  it("returns UNAVAILABLE when no counter is open", () => {
    const clock = new FrozenClock(baseTime);
    const result = calculateWaitEstimates({
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5, 6, 7],
      counters: [
        { id: "counter-1", isOpen: false, doctorAvailable: true },
        { id: "counter-2", isOpen: true, doctorAvailable: false },
      ],
      waitingTokens: [{ id: "token-1", seq: 1, createdAt: baseTime }],
      clock,
    });

    expect(result.estimates[0]?.status).toBe(WaitEstimateStatus.UNAVAILABLE);
    expect(result.estimates[0]?.minutes).toBeNull();
  });

  it("satisfies monotonicity: adding a counter never increases any wait time", () => {
    const clock = new FrozenClock(baseTime);
    const tokens = [
      { id: "t1", seq: 1, createdAt: baseTime },
      { id: "t2", seq: 2, createdAt: baseTime },
      { id: "t3", seq: 3, createdAt: baseTime },
      { id: "t4", seq: 4, createdAt: baseTime },
    ];

    const baseCounters = [
      { id: "c1", isOpen: true, doctorAvailable: true, activeTokenStartedAt: baseTime },
    ];

    const res1 = calculateWaitEstimates({
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5],
      counters: baseCounters,
      waitingTokens: tokens,
      clock,
    });

    const res2 = calculateWaitEstimates({
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5],
      counters: [
        ...baseCounters,
        { id: "c2", isOpen: true, doctorAvailable: true, activeTokenStartedAt: null },
      ],
      waitingTokens: tokens,
      clock,
    });

    for (let i = 0; i < tokens.length; i++) {
      const wait1 = res1.estimates[i]?.minutes!;
      const wait2 = res2.estimates[i]?.minutes!;
      expect(wait2).toBeLessThanOrEqual(wait1);
    }
  });

  it("satisfies monotonicity: adding a patient ahead never decreases wait time", () => {
    const clock = new FrozenClock(baseTime);
    const counters = [
      { id: "c1", isOpen: true, doctorAvailable: true, activeTokenStartedAt: null },
    ];

    const patientA = { id: "pA", seq: 10, createdAt: new Date(baseTime.getTime() + 1000) };

    const resNoPreceding = calculateWaitEstimates({
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5],
      counters,
      waitingTokens: [patientA],
      clock,
    });

    const patientAhead = { id: "pAhead", seq: 1, createdAt: baseTime };

    const resWithPreceding = calculateWaitEstimates({
      departmentDefaultMinutes: 5,
      recentCompletedDurationsMinutes: [5],
      counters,
      waitingTokens: [patientAhead, patientA],
      clock,
    });

    const waitWithout = resNoPreceding.estimates.find((e) => e.tokenId === "pA")?.minutes!;
    const waitWith = resWithPreceding.estimates.find((e) => e.tokenId === "pA")?.minutes!;
    expect(waitWith).toBeGreaterThanOrEqual(waitWithout);
  });
});
