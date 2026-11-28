import { describe, it, expect } from "vitest";
import { transitionTokenState, canRequeueToken } from "@/lib/queue/state-machine";
import { TokenState } from "@/lib/generated/client";
import { AppError } from "@/lib/errors";

describe("Queue State Machine", () => {
  it("allows standard happy path transitions: WAITING -> CALLED -> IN_SERVICE -> COMPLETED", () => {
    const step1 = transitionTokenState({
      currentState: TokenState.WAITING,
      targetState: TokenState.CALLED,
      requeueCount: 0,
    });
    expect(step1.nextState).toBe(TokenState.CALLED);
    expect(step1.isClosed).toBe(false);

    const step2 = transitionTokenState({
      currentState: TokenState.CALLED,
      targetState: TokenState.IN_SERVICE,
      requeueCount: 0,
    });
    expect(step2.nextState).toBe(TokenState.IN_SERVICE);
    expect(step2.isClosed).toBe(false);

    const step3 = transitionTokenState({
      currentState: TokenState.IN_SERVICE,
      targetState: TokenState.COMPLETED,
      requeueCount: 0,
    });
    expect(step3.nextState).toBe(TokenState.COMPLETED);
    expect(step3.isClosed).toBe(true);
  });

  it("handles CALLED -> NO_SHOW and allows first requeue back to WAITING", () => {
    // 1st no show
    const step1 = transitionTokenState({
      currentState: TokenState.CALLED,
      targetState: TokenState.NO_SHOW,
      requeueCount: 0,
    });
    expect(step1.nextState).toBe(TokenState.NO_SHOW);
    expect(step1.isClosed).toBe(false);
    expect(canRequeueToken(TokenState.NO_SHOW, 0)).toBe(true);

    // Requeue to WAITING (increments requeueCount to 1)
    const step2 = transitionTokenState({
      currentState: TokenState.NO_SHOW,
      targetState: TokenState.WAITING,
      requeueCount: 0,
    });
    expect(step2.nextState).toBe(TokenState.WAITING);
    expect(step2.nextRequeueCount).toBe(1);
    expect(step2.isClosed).toBe(false);

    // Called again
    const step3 = transitionTokenState({
      currentState: TokenState.WAITING,
      targetState: TokenState.CALLED,
      requeueCount: 1,
    });
    expect(step3.nextState).toBe(TokenState.CALLED);

    // 2nd no show: closes the token permanently
    const step4 = transitionTokenState({
      currentState: TokenState.CALLED,
      targetState: TokenState.NO_SHOW,
      requeueCount: 1,
    });
    expect(step4.nextState).toBe(TokenState.NO_SHOW);
    expect(step4.isClosed).toBe(true);
    expect(canRequeueToken(TokenState.NO_SHOW, 1)).toBe(false);

    // Attempting a second requeue throws RuleViolation
    expect(() =>
      transitionTokenState({
        currentState: TokenState.NO_SHOW,
        targetState: TokenState.WAITING,
        requeueCount: 1,
      })
    ).toThrowError(AppError);
  });

  it("rejects illegal transitions with RuleViolation 409", () => {
    // WAITING cannot jump directly to IN_SERVICE or COMPLETED
    expect(() =>
      transitionTokenState({
        currentState: TokenState.WAITING,
        targetState: TokenState.IN_SERVICE,
        requeueCount: 0,
      })
    ).toThrowError(AppError);

    expect(() =>
      transitionTokenState({
        currentState: TokenState.WAITING,
        targetState: TokenState.COMPLETED,
        requeueCount: 0,
      })
    ).toThrowError(AppError);

    // COMPLETED cannot be modified
    expect(() =>
      transitionTokenState({
        currentState: TokenState.COMPLETED,
        targetState: TokenState.WAITING,
        requeueCount: 0,
      })
    ).toThrowError(AppError);
  });
});
