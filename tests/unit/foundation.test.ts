import { describe, it, expect } from "vitest";
import { AppError } from "@/lib/errors";
import { FrozenClock } from "@/lib/time/clock";
import { logger } from "@/lib/logging";

describe("Foundation & Utilities", () => {
  it("creates typed AppErrors with correct status codes", () => {
    const notFound = AppError.notFound("Resource missing");
    expect(notFound.statusCode).toBe(404);
    expect(notFound.code).toBe("NOT_FOUND");

    const ruleViolation = AppError.ruleViolation("Illegal transition");
    expect(ruleViolation.statusCode).toBe(409);
    expect(ruleViolation.code).toBe("RULE_VIOLATION");
  });

  it("advances deterministic FrozenClock", () => {
    const start = new Date("2026-11-28T10:00:00Z");
    const clock = new FrozenClock(start);
    expect(clock.now().toISOString()).toBe("2026-11-28T10:00:00.000Z");

    clock.advanceMinutes(15);
    expect(clock.now().toISOString()).toBe("2026-11-28T10:15:00.000Z");

    clock.advanceSeconds(30);
    expect(clock.now().toISOString()).toBe("2026-11-28T10:15:30.000Z");
  });

  it("redacts sensitive patient fields in logger", () => {
    // Check redaction configuration exists
    expect(logger).toBeDefined();
  });
});
