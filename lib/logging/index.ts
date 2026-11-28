import pino from "pino";

// Redact patient identifiers, passwords, secrets, cookies
// Keys with hyphens in fast-redact must use bracket syntax: '["set-cookie"]'
const redactedPaths = [
  "patientName",
  "patientPhone",
  "*.patientName",
  "*.patientPhone",
  "password",
  "passwordHash",
  "trackerLink",
  "trackerLinkId",
  "linkId",
  "authorization",
  "cookie",
  '["set-cookie"]',
];

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: redactedPaths,
    censor: "[REDACTED]",
  },
  base: {
    service: "hospitalflow",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function createRequestLogger(requestId: string, route?: string) {
  return logger.child({ requestId, route });
}
