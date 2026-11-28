import crypto from "crypto";

export function generateTrackerLink(): { rawLinkToken: string; linkHash: string } {
  // 32 cryptographically secure random bytes in URL-safe base64
  const buffer = crypto.randomBytes(32);
  const rawLinkToken = buffer.toString("base64url");
  const linkHash = hashTrackerLink(rawLinkToken);
  return { rawLinkToken, linkHash };
}

export function hashTrackerLink(rawLinkToken: string): string {
  return crypto.createHash("sha256").update(rawLinkToken).digest("hex");
}
