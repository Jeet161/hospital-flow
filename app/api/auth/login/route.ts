import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/contracts";
import { verifyPassword, createSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/ratelimit";

export const POST = handleRoute(async (req: NextRequest) => {
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  
  try {
    await checkRateLimit({ key: `login:${ip}`, maxRequests: 15, windowSeconds: 60 });
  } catch (err) {
    // If rate limiter encounters any issue, don't crash login
    console.warn("Rate limit check warning:", err);
  }

  const body = await req.json();
  const parsed = loginSchema.parse(body);

  const user = await prisma.staffUser.findUnique({
    where: { username: parsed.username },
  });

  if (!user || !user.active) {
    throw AppError.auth("Invalid username or password");
  }

  // Account lockout check
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw AppError.forbidden("Account is temporarily locked. Please try again later.");
  }

  const isMatch = await verifyPassword(parsed.password, user.passwordHash);

  if (!isMatch) {
    const failedLogins = user.failedLogins + 1;
    let lockedUntil = user.lockedUntil;
    if (failedLogins >= 5) {
      lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins lock
    }

    await prisma.staffUser.update({
      where: { id: user.id },
      data: { failedLogins, lockedUntil },
    });

    throw AppError.auth("Invalid username or password");
  }

  // Reset failed logins on success
  await prisma.staffUser.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null },
  });

  // Lookup department code for routing
  let departmentCode: string | null = null;
  if (user.departmentId) {
    const dept = await prisma.department.findUnique({
      where: { id: user.departmentId },
      select: { code: true },
    });
    departmentCode = dept?.code ?? null;
  }

  const { token, expiresAt, sessionCookieName } = await createSession(user);

  const response = NextResponse.json({
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      departmentId: user.departmentId,
      departmentCode,
    },
    expiresAt: expiresAt.toISOString(),
  });

  response.cookies.set({
    name: sessionCookieName,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  return response;
});
