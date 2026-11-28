import { TokenState } from "@/lib/generated/client";
import { AppError } from "@/lib/errors";

export interface StateTransitionInput {
  currentState: TokenState;
  targetState: TokenState;
  requeueCount: number;
}

export interface StateTransitionResult {
  nextState: TokenState;
  nextRequeueCount: number;
  isClosed: boolean;
}

/**
 * Valid Queue State Machine Transitions:
 * - WAITING -> CALLED
 * - CALLED -> IN_SERVICE
 * - IN_SERVICE -> COMPLETED
 * - CALLED -> NO_SHOW
 * - NO_SHOW -> WAITING (only if requeueCount === 0; increments requeueCount to 1)
 *
 * Any second NO_SHOW with requeueCount >= 1 cannot be requeued (it remains permanently closed).
 * Any other transition throws AppError.ruleViolation (HTTP 409).
 */
export function transitionTokenState(input: StateTransitionInput): StateTransitionResult {
  const { currentState, targetState, requeueCount } = input;

  if (currentState === TokenState.WAITING && targetState === TokenState.CALLED) {
    return { nextState: TokenState.CALLED, nextRequeueCount: requeueCount, isClosed: false };
  }

  if (currentState === TokenState.CALLED && targetState === TokenState.IN_SERVICE) {
    return { nextState: TokenState.IN_SERVICE, nextRequeueCount: requeueCount, isClosed: false };
  }

  if (currentState === TokenState.IN_SERVICE && targetState === TokenState.COMPLETED) {
    return { nextState: TokenState.COMPLETED, nextRequeueCount: requeueCount, isClosed: true };
  }

  if (currentState === TokenState.CALLED && targetState === TokenState.NO_SHOW) {
    // If requeueCount >= 1, this is a second no-show: token is permanently closed
    const isClosed = requeueCount >= 1;
    return { nextState: TokenState.NO_SHOW, nextRequeueCount: requeueCount, isClosed };
  }

  if (currentState === TokenState.NO_SHOW && targetState === TokenState.WAITING) {
    if (requeueCount >= 1) {
      throw AppError.ruleViolation("Patient has already been requeued once. A second requeue is not permitted.");
    }
    return { nextState: TokenState.WAITING, nextRequeueCount: requeueCount + 1, isClosed: false };
  }

  throw AppError.ruleViolation(
    `Illegal token state transition from ${currentState} to ${targetState}`
  );
}

export function canRequeueToken(state: TokenState, requeueCount: number): boolean {
  return state === TokenState.NO_SHOW && requeueCount === 0;
}
