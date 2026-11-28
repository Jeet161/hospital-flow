import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { verifySession, SessionPayload } from "@/lib/auth";
import { StaffRole } from "@/lib/generated/client";

export async function authenticateRequest(req: NextRequest): Promise<SessionPayload> {
  const cookieHeader = req.cookies.get("hospitalflow_session")?.value;
  const authHeader = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const token = cookieHeader || authHeader;

  if (!token) {
    throw AppError.auth("Authentication required");
  }

  return verifySession(token);
}

export function requireRole(session: SessionPayload, allowedRoles: StaffRole[]): void {
  if (!allowedRoles.includes(session.role)) {
    throw AppError.forbidden(`Requires role: ${allowedRoles.join(" or ")}`);
  }
}

export function requireDepartment(session: SessionPayload, departmentId: string): void {
  if (session.role === StaffRole.ADMIN) {
    return; // Admin can act on all departments
  }
  if (session.role !== StaffRole.DEPARTMENT || session.departmentId !== departmentId) {
    throw AppError.forbidden("Access denied: Not authorized for this department");
  }
}
