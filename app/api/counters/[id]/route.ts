import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { CounterService } from "@/lib/services/counter-service";
import { updateCounterSchema } from "@/lib/contracts";

export const PATCH = handleRoute(async (req: NextRequest, { params, requestId }) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.DEPARTMENT, StaffRole.ADMIN]);

  const counterId = params.id as string;
  const body = await req.json();
  const parsed = updateCounterSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const updated = await CounterService.updateCounter(counterId, parsed, actor);
  return { counter: updated };
});
