import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { TrackerService } from "@/lib/services/tracker-service";
import { checkRateLimit } from "@/lib/ratelimit";
import crypto from "crypto";

export const GET = handleRoute(async (req: NextRequest, { params }) => {
  const linkId = params.linkId as string;
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";

  // Rate limit tracker link access per IP to resist link brute-forcing
  try {
    await checkRateLimit({
      key: `tracker:${ip}`,
      maxRequests: 120,
      windowSeconds: 60,
    });
  } catch (err) {
    console.warn("Tracker rate limit check warning:", err);
  }

  let data;
  try {
    data = await TrackerService.getTrackerData(linkId);
  } catch (err: any) {
    // Fallback: If linkId is not a raw cryptographic token, resolve by token number (e.g. C-001) or visit number
    try {
      data = await TrackerService.getTrackerByQuery(linkId);
    } catch {
      throw err;
    }
  }

  // Support ETag caching
  const etag = crypto
    .createHash("md5")
    .update(JSON.stringify(data))
    .digest("hex");

  const ifNoneMatch = req.headers.get("if-none-match");
  if (ifNoneMatch === etag) {
    return new NextResponse(null, { status: 304 });
  }

  return NextResponse.json(data, {
    status: 200,
    headers: {
      ETag: etag,
      "Cache-Control": "no-store, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
});
