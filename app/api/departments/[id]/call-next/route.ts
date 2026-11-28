import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireDepartment } from "@/lib/auth/guard";
import { QueueService } from "@/lib/services/queue-service";
import { z } from "zod";

const callNextSchema = z.object({
  counterId: z.string().uuid("Invalid counter ID"),
});

export const POST = handleRoute(async (req: NextRequest, { params, requestId }) => {
  const session = await authenticateRequest(req);
  const departmentId = params.id as string;
  requireDepartment(session, departmentId);

  const body = await req.json();
  const parsed = callNextSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const calledToken = await QueueService.callNext(departmentId, parsed.counterId, actor);
  return { token: calledToken };
});
