import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { registerVisitSchema } from "@/lib/contracts";
import { VisitService } from "@/lib/services/visit-service";
import { executeIdempotent } from "@/lib/idempotency";
import { AppError } from "@/lib/errors";

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.RECEPTION, StaffRole.ADMIN]);

  const idempotencyKey = req.headers.get("idempotency-key");
  const body = await req.json().catch(() => ({}));
  const parsed = registerVisitSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  if (idempotencyKey) {
    const result = await executeIdempotent(
      idempotencyKey,
      "/api/visits",
      parsed,
      async () => {
        const data = await VisitService.registerVisit(parsed, actor);
        return { status: 201, body: data };
      }
    );
    return result.body;
  }

  return VisitService.registerVisit(parsed, actor);
});
