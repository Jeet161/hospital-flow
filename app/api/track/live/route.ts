import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { TrackerService } from "@/lib/services/tracker-service";

export const GET = handleRoute(async (req: NextRequest) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") || "";

  const data = await TrackerService.getTrackerByQuery(q);
  return data;
});
