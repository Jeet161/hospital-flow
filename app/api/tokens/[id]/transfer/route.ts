import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest } from "@/lib/auth/guard";
import { QueueService } from "@/lib/services/queue-service";
import { transferTokenSchema } from "@/lib/contracts";

export const POST = handleRoute(async (req: NextRequest, { params, requestId }) => {
  const session = await authenticateRequest(req);
  const tokenId = params.id as string;

  const body = await req.json();
  const parsed = transferTokenSchema.parse(body);

  const actor = {
    userId: session.userId,
    role: session.role,
    requestId,
  };

  const newToken = await QueueService.transferToken(tokenId, parsed.targetDepartmentId, actor);
  return { token: newToken };
});
