import { handleRoute } from "@/lib/http";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export const GET = handleRoute(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: "ready",
      database: "connected",
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    throw AppError.internal("Database readiness probe failed: " + (err instanceof Error ? err.message : String(err)));
  }
});
