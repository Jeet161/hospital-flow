import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import crypto from "crypto";

export interface IdempotentResult<T> {
  status: number;
  body: T;
  cached: boolean;
}

export async function executeIdempotent<T>(
  key: string,
  route: string,
  requestPayload: unknown,
  handler: () => Promise<{ status: number; body: T }>
): Promise<IdempotentResult<T>> {
  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(requestPayload || {}))
    .digest("hex");

  // Check existing idempotency key
  const existing = await prisma.idempotencyKey.findUnique({
    where: {
      key_route: {
        key,
        route,
      },
    },
  });

  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw AppError.validation(
        "Idempotency key reused with different request payload",
        { key, route }
      );
    }
    return {
      status: existing.responseStatus,
      body: JSON.parse(existing.responseBody) as T,
      cached: true,
    };
  }

  // Execute actual handler
  const { status, body } = await handler();

  // Store key with 24h expiration
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.idempotencyKey.create({
    data: {
      key,
      route,
      requestHash,
      responseStatus: status,
      responseBody: JSON.stringify(body),
      expiresAt,
    },
  });

  return { status, body, cached: false };
}
