import { Clock } from "@/lib/time/clock";
import { WaitEstimateStatus } from "@/lib/generated/client";

export interface CounterInfo {
  id: string;
  isOpen: boolean;
  doctorAvailable: boolean;
  // If in service, the startedAt timestamp of the active token
  activeTokenStartedAt?: Date | null;
}

export interface WaitingTokenInfo {
  id: string;
  seq: number;
  createdAt: Date;
}

export interface WaitEngineInput {
  departmentDefaultMinutes: number;
  recentCompletedDurationsMinutes: number[]; // Durations (in minutes) of last up to 30 completed services
  counters: CounterInfo[];
  waitingTokens: WaitingTokenInfo[];
  clock: Clock;
}

export interface TokenWaitEstimate {
  tokenId: string;
  minutes: number | null;
  status: WaitEstimateStatus;
}

export interface WaitEngineOutput {
  baselineMinutes: number;
  confidence: "HIGH" | "LOW";
  estimates: TokenWaitEstimate[];
}

/**
 * Pure calculation of wait times:
 * 1. Baseline = median duration of completed services in the last 30 completed services.
 *    - If 0 completed services, use department default minutes with status LOW_CONFIDENCE.
 * 2. Available counters = counters where isOpen === true and doctorAvailable === true.
 *    - If no open counters, wait time is UNAVAILABLE for all waiting tokens.
 * 3. Each open counter's freeAt = remaining time of its current service (or 0 if idle).
 *    remaining time = max(1, baseline - elapsedMinutes).
 * 4. For each waiting token in order (sorted by createdAt, seq ascending):
 *    - assign to counter with smallest freeAt
 *    - estimate = ceil(freeAt)
 *    - freeAt += baseline
 */
export function calculateWaitEstimates(input: WaitEngineInput): WaitEngineOutput {
  const { departmentDefaultMinutes, recentCompletedDurationsMinutes, counters, waitingTokens, clock } = input;

  // 1. Calculate baseline duration (median)
  let baselineMinutes: number;
  let confidence: "HIGH" | "LOW" = "HIGH";

  if (recentCompletedDurationsMinutes.length === 0) {
    baselineMinutes = Math.max(1, Math.round(departmentDefaultMinutes));
    confidence = "LOW";
  } else {
    const sorted = [...recentCompletedDurationsMinutes].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 !== 0 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
    baselineMinutes = Math.max(1, Math.round(median));
    if (recentCompletedDurationsMinutes.length < 5) {
      confidence = "LOW";
    }
  }

  // 2. Identify available counters
  const activeCounters = counters.filter((c) => c.isOpen && c.doctorAvailable);

  // If no counters are available, return UNAVAILABLE for all waiting tokens
  if (activeCounters.length === 0) {
    return {
      baselineMinutes,
      confidence,
      estimates: waitingTokens.map((t) => ({
        tokenId: t.id,
        minutes: null,
        status: WaitEstimateStatus.UNAVAILABLE,
      })),
    };
  }

  // 3. Compute initial freeAt for each counter
  const now = clock.now().getTime();
  const counterFreeAt: number[] = activeCounters.map((c) => {
    if (!c.activeTokenStartedAt) {
      return 0; // Idle counter is free immediately
    }
    const elapsedMinutes = Math.max(0, (now - c.activeTokenStartedAt.getTime()) / (60 * 1000));
    const remaining = Math.max(1, baselineMinutes - elapsedMinutes);
    return remaining;
  });

  // Sort waiting tokens deterministically by (createdAt, seq)
  const orderedWaitingTokens = [...waitingTokens].sort((a, b) => {
    const timeDiff = a.createdAt.getTime() - b.createdAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.seq - b.seq;
  });

  // 4. Assign tokens in order to the earliest free counter
  const status: WaitEstimateStatus =
    confidence === "LOW" ? WaitEstimateStatus.LOW_CONFIDENCE : WaitEstimateStatus.OK;

  const estimates: TokenWaitEstimate[] = [];

  for (const token of orderedWaitingTokens) {
    // Find index of counter with minimal freeAt
    let minIndex = 0;
    let minFreeAt = counterFreeAt[0]!;

    for (let i = 1; i < counterFreeAt.length; i++) {
      if (counterFreeAt[i]! < minFreeAt) {
        minFreeAt = counterFreeAt[i]!;
        minIndex = i;
      }
    }

    const estimatedWaitMinutes = Math.ceil(minFreeAt);

    estimates.push({
      tokenId: token.id,
      minutes: estimatedWaitMinutes,
      status,
    });

    // Advance the chosen counter's freeAt by baseline
    counterFreeAt[minIndex] = minFreeAt + baselineMinutes;
  }

  return {
    baselineMinutes,
    confidence,
    estimates,
  };
}
