import { describe, it, expect } from "vitest";
import { formatTokenNumber, formatVisitNumber } from "@/lib/queue/numbering";
import { generateTrackerLink, hashTrackerLink } from "@/lib/auth/tracker-link";

describe("Token Numbering & Tracker Links", () => {
  it("formats token numbers with prefix and 3-digit padding", () => {
    expect(formatTokenNumber("R", 1)).toBe("R-001");
    expect(formatTokenNumber("C", 14)).toBe("C-014");
    expect(formatTokenNumber("l", 205)).toBe("L-205");
  });

  it("formats visit numbers with V- prefix and 6-digit padding", () => {
    expect(formatVisitNumber(1)).toBe("V-000001");
    expect(formatVisitNumber(123)).toBe("V-000123");
  });

  it("generates opaque 32+ byte tracker links and verifies SHA-256 hash", () => {
    const { rawLinkToken, linkHash } = generateTrackerLink();
    expect(rawLinkToken.length).toBeGreaterThanOrEqual(40);
    expect(linkHash.length).toBe(64); // sha256 hex string

    // Consistent hashing
    const rehashed = hashTrackerLink(rawLinkToken);
    expect(rehashed).toBe(linkHash);
  });
});
