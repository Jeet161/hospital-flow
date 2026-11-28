import { prisma } from "../lib/db";
import { patientBookingSchema } from "../lib/contracts";
import { VisitService } from "../lib/services/visit-service";

async function testBookingDirectly() {
  console.log("Testing VisitService.registerVisit directly...");
  try {
    const actor = { role: "PATIENT_SELF_SERVICE", requestId: "test-req" };
    const res = await VisitService.registerVisit(
      { patientName: "Ananya Verma", patientPhone: "9876543210", targetDepartmentCode: "R" as any },
      actor
    );
    console.log("VisitService response:", res);
  } catch (err) {
    console.error("Direct error in VisitService:", err);
  } finally {
    await prisma.$disconnect();
  }
}

testBookingDirectly();
