import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { prisma } from "@/lib/db";
import { TokenState } from "@/lib/generated/client";

export const GET = handleRoute(async (req: NextRequest) => {
  const [waitingCount, calledCount, inServiceCount, completedCount, noShowCount] = await Promise.all([
    prisma.token.count({ where: { state: TokenState.WAITING } }),
    prisma.token.count({ where: { state: TokenState.CALLED } }),
    prisma.token.count({ where: { state: TokenState.IN_SERVICE } }),
    prisma.token.count({ where: { state: TokenState.COMPLETED } }),
    prisma.token.count({ where: { state: TokenState.NO_SHOW } }),
  ]);

  const inProcessCount = calledCount + inServiceCount;

  const tokens = await prisma.token.findMany({
    take: 50,
    orderBy: [
      { createdAt: "desc" },
    ],
    include: {
      department: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
      counter: {
        select: {
          id: true,
          label: true,
          doctorName: true,
          specialty: true,
        },
      },
      visit: {
        select: {
          id: true,
          visitNumber: true,
          patientName: true,
          patientPhone: true,
          treatmentReason: true,
        },
      },
      waitEstimate: {
        select: {
          minutes: true,
          status: true,
        },
      },
    },
  });

  // Calculate waiting positions for active tokens
  const waitingTokens = tokens.filter((t) => t.state === TokenState.WAITING);
  const positionMap = new Map<string, number>();
  waitingTokens
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .forEach((t, idx) => {
      positionMap.set(t.id, idx + 1);
    });

  const formattedTokens = tokens.map((t) => ({
    id: t.id,
    number: t.number,
    state: t.state,
    departmentName: t.department.name,
    departmentCode: t.department.code,
    patientName: t.visit?.patientName || "Anonymous Patient",
    patientPhone: t.visit?.patientPhone || null,
    treatmentReason: t.visit?.treatmentReason || "General Clinical Consultation",
    visitNumber: t.visit?.visitNumber || "N/A",
    counterLabel: t.counter?.label || null,
    doctorName: t.assignedDoctorName || t.counter?.doctorName || null,
    doctorSpecialty: t.counter?.specialty || null,
    waitMinutes: t.waitEstimate?.minutes ?? null,
    position: positionMap.get(t.id) ?? null,
    createdAt: t.createdAt.toISOString(),
    calledAt: t.calledAt?.toISOString() || null,
    completedAt: t.completedAt?.toISOString() || null,
  }));

  return {
    summary: {
      waiting: waitingCount,
      inProcess: inProcessCount,
      completed: completedCount,
      leftOut: noShowCount,
      total: waitingCount + inProcessCount + completedCount + noShowCount,
    },
    tokens: formattedTokens,
    timestamp: new Date().toISOString(),
  };
});
