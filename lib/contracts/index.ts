import { z } from "zod";
import { DepartmentCode, CounterStatus, StaffRole, TokenState } from "@/lib/generated/client";

// Auth
export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

// Self-service Patient Booking with treatment reason
export const patientBookingSchema = z.object({
  patientName: z.string().min(2, "Name must be at least 2 characters").max(100),
  patientPhone: z.string().min(10, "Phone number must be at least 10 digits").max(20),
  treatmentReason: z.string().max(250).optional().default("General Clinical Consultation"),
  targetDepartmentCode: z.nativeEnum(DepartmentCode).default(DepartmentCode.C),
  forceNew: z.boolean().optional(),
});

// Visit registration by staff
export const registerVisitSchema = z.object({
  patientName: z.string().max(100).optional(),
  patientPhone: z.string().max(20).optional(),
  treatmentReason: z.string().max(250).optional(),
  targetDepartmentCode: z.nativeEnum(DepartmentCode).optional(),
});

// Counter update
export const updateCounterSchema = z.object({
  status: z.nativeEnum(CounterStatus).optional(),
  doctorAvailable: z.boolean().optional(),
  doctorName: z.string().optional(),
  specialty: z.string().optional(),
  onEmergencyLeave: z.boolean().optional(),
});

// Emergency leave & relief doctor handoff
export const emergencyLeaveSchema = z.object({
  counterId: z.string().uuid("Invalid counter ID"),
  reliefCounterId: z.string().uuid("Invalid relief counter ID").optional(),
  reason: z.string().min(3, "Reason required"),
});

// Transfer token
export const transferTokenSchema = z.object({
  targetDepartmentId: z.string().uuid("Invalid target department ID"),
  treatmentNotes: z.string().max(250).optional(),
});

// What-If
export const whatIfSchema = z.object({
  departmentId: z.string().uuid("Invalid department ID"),
  counterId: z.string().uuid("Invalid counter ID"),
});
