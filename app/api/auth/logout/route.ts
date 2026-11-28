import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest } from "@/lib/auth/guard";
import { revokeSession } from "@/lib/auth";

export const POST = handleRoute(async (req: NextRequest) => {
  try {
    const session = await authenticateRequest(req);
    await revokeSession(session.sessionId);
  } catch {
    // Graceful logout even if session was expired
  }

  const response = NextResponse.json({ message: "Logged out successfully" });
  response.cookies.set({
    name: "hospitalflow_session",
    value: "",
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });
  return response;
});
