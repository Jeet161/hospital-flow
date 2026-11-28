import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { AdminService } from "@/lib/services/admin-service";
import { whatIfSchema } from "@/lib/contracts";

export const POST = handleRoute(async (req: NextRequest) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.ADMIN]);

  const body = await req.json();
  const parsed = whatIfSchema.parse(body);

  const simulation = await AdminService.simulateWhatIf(parsed.departmentId, parsed.counterId);
  return simulation;
});
