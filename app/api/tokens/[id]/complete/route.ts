import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest } from "@/lib/auth/guard";
import { QueueService } from "@/lib/services/queue-service";

export const POST = handleRoute(async (req: NextRequest, { params, requestId }) => {
  const session = await authenticateRequest(req);
  const tokenId = params.id as string;

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const updated = await QueueService.completeService(tokenId, actor);
  return { token: updated };
});
