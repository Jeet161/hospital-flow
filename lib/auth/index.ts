import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import { StaffRole } from "@/lib/generated/client";

const JWT_KEY = new TextEncoder().encode(env.JWT_SECRET);
const SESSION_COOKIE_NAME = "hospitalflow_session";
const SESSION_EXPIRY_HOURS = 12;

export interface SessionPayload {
  userId: string;
  username: string;
  role: StaffRole;
  departmentId?: string | null;
  sessionId: string;
}

export async function hashPassword(plain: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSession(user: { id: string; username: string; role: StaffRole; departmentId?: string | null }) {
  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_HOURS * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId: user.id,
      expiresAt,
    },
  });

  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    role: user.role,
    departmentId: user.departmentId ?? null,
    sessionId: session.id,
  };

  const token = await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_EXPIRY_HOURS}h`)
    .sign(JWT_KEY);

  return { token, expiresAt, sessionCookieName: SESSION_COOKIE_NAME };
}

export async function verifySession(token: string): Promise<SessionPayload> {
  try {
    const { payload } = await jwtVerify(token, JWT_KEY);
    const sessionData = payload as unknown as SessionPayload;

    const session = await prisma.session.findUnique({
      where: { id: sessionData.sessionId },
      include: { user: true },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw AppError.auth("Session expired or revoked");
    }

    if (!session.user.active) {
      throw AppError.auth("User account is inactive");
    }

    return sessionData;
  } catch {
    throw AppError.auth("Invalid or expired session");
  }
}

export async function revokeSession(sessionId: string) {
  await prisma.session.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
}
