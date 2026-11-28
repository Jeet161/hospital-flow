import { NextRequest, NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { patientBookingSchema } from "@/lib/contracts";
import { VisitService } from "@/lib/services/visit-service";
import { checkRateLimit } from "@/lib/ratelimit";

export const POST = handleRoute(async (req: NextRequest, { requestId }) => {
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";

  await checkRateLimit({
    key: `patient-booking:${ip}`,
    maxRequests: 15,
    windowSeconds: 60,
  });

  const body = await req.json();
  const parsed = patientBookingSchema.parse(body);

  const actor = {
    userId: null,
    role: "PATIENT_SELF_SERVICE",
    requestId,
  };

  const result = await VisitService.registerVisit(
    {
      patientName: parsed.patientName,
      patientPhone: parsed.patientPhone,
      treatmentReason: parsed.treatmentReason,
      targetDepartmentCode: parsed.targetDepartmentCode,
      forceNew: parsed.forceNew,
    },
    actor
  );

  return {
    success: true,
    message: "Appointment and digital token successfully booked!",
    visit: result.visit,
    token: result.token,
    tracker: result.tracker,
    account: {
      patientName: parsed.patientName,
      patientPhone: parsed.patientPhone,
      treatmentReason: parsed.treatmentReason,
      visitNumber: result.visit.visitNumber,
      tokenNumber: result.token.number,
      trackerUrl: `/track/${result.tracker.rawLinkToken}`,
      accountNotice: "Your personal patient portal account has been provisioned with this visit number and private access link.",
    },
  };
});
