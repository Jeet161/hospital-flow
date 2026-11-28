import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireRole } from "@/lib/auth/guard";
import { StaffRole } from "@/lib/generated/client";
import { AdminService } from "@/lib/services/admin-service";

export const GET = handleRoute(async (req: NextRequest) => {
  const session = await authenticateRequest(req);
  requireRole(session, [StaffRole.ADMIN]);

  const overview = await AdminService.getDashboardOverview();
  return { departments: overview };
});
