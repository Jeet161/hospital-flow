import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { DoctorEmergencyService } from "@/lib/services/emergency-service";
import { z } from "zod";

const restoreSchema = z.object({
  counterId: z.string().uuid(),
});

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.ADMIN, StaffRole.DEPARTMENT]);

  const body = await req.json();
  const parsed = restoreSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const restored = await DoctorEmergencyService.restoreDoctorCounter(parsed.counterId, actor);
  return { success: true, counter: restored };
});
