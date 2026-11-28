import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { VisitService } from "@/lib/services/visit-service";
import { z } from "zod";

const cancelSchema = z.object({
  visitId: z.string().uuid("Invalid visit ID"),
});

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const body = await req.json();
  const parsed = cancelSchema.parse(body);

  const actor = {
    userId: null,
    role: "PATIENT_SELF_SERVICE",
    requestId,
  };

  const result = await VisitService.cancelVisit(parsed.visitId, actor);
  return result;
});
