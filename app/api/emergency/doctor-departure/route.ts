import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { DoctorEmergencyService } from "@/lib/services/emergency-service";
import { emergencyLeaveSchema } from "@/lib/contracts";

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.ADMIN, StaffRole.DEPARTMENT]);

  const body = await req.json();
  const parsed = emergencyLeaveSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const result = await DoctorEmergencyService.handleDoctorEmergency(
    parsed.counterId,
    parsed.reliefCounterId,
    parsed.reason,
    actor
  );

  return result;
});
