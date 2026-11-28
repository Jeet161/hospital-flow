import { describe, it, expect } from "vitest";
import { AppError } from "@/lib/errors";
import { requireRole, requireDepartment } from "@/lib/auth/guard";
import { SessionPayload } from "@/lib/auth";
import { StaffRole } from "@/lib/generated/client";

describe("Security Sweep: Unauthenticated & Role Boundaries", () => {
  const receptionSession: SessionPayload = {
    userId: "usr-1",
    username: "receptionist",
    role: StaffRole.RECEPTION,
    departmentId: "dept-r",
    sessionId: "sess-1",
  };

  const doctorConsultSession: SessionPayload = {
    userId: "usr-2",
    username: "dr_house",
    role: StaffRole.DEPARTMENT,
    departmentId: "dept-c",
    sessionId: "sess-2",
  };

  it("blocks non-admin users from admin dashboard guard", () => {
    expect(() => requireRole(receptionSession, [StaffRole.ADMIN])).toThrowError(AppError);
    expect(() => requireRole(doctorConsultSession, [StaffRole.ADMIN])).toThrowError(AppError);
  });

  it("blocks department staff from acting outside their designated department", () => {
    // Dr House is assigned to Consultation (dept-c), attempts to act on Laboratory (dept-l)
    expect(() => requireDepartment(doctorConsultSession, "dept-l")).toThrowError(AppError);

    // Acting on own department succeeds without error
    expect(() => requireDepartment(doctorConsultSession, "dept-c")).not.toThrow();
  });

  it("allows admin global access to any department", () => {
    const adminSession: SessionPayload = {
      userId: "usr-admin",
      username: "chief_of_surgery",
      role: StaffRole.ADMIN,
      departmentId: null,
      sessionId: "sess-adm",
    };

    expect(() => requireDepartment(adminSession, "dept-l")).not.toThrow();
  });
});
