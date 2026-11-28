import { prisma } from "../lib/db";
import { DepartmentCode, TokenState, VisitStatus } from "../lib/generated/client";
import { formatTokenNumber, formatVisitNumber } from "../lib/queue/numbering";
import { generateTrackerLink } from "../lib/auth/tracker-link";

async function createDirectSamplePatient() {
  const dept = await prisma.department.findUniqueOrThrow({
    where: { code: DepartmentCode.R },
  });

  const { rawLinkToken, linkHash } = generateTrackerLink();
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);

  const visit = await prisma.visit.create({
    data: {
      visitNumber: "V-000001",
      patientName: "Jeet",
      patientPhone: "1234567890",
      status: VisitStatus.OPEN,
      trackerLinkHash: linkHash,
      trackerLinkExpiresAt: expiresAt,
    },
  });

  const token = await prisma.token.create({
    data: {
      visitId: visit.id,
      departmentId: dept.id,
      number: "R-001",
      seq: 1,
      state: TokenState.WAITING,
    },
  });

  await prisma.waitEstimate.create({
    data: {
      tokenId: token.id,
      minutes: 5,
      status: "OK",
    },
  });

  console.log("Sample patient created directly on Neon!");
  console.log("Visit:", visit.visitNumber);
  console.log("Token:", token.number);
  console.log("Link Token:", rawLinkToken);
  await prisma.$disconnect();
}

createDirectSamplePatient().catch(console.error);
