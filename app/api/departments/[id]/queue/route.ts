import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireDepartment } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { TokenState } from "@/lib/generated/client";
import { memoryCache } from "@/lib/cache";
import { TimetableService } from "@/lib/services/timetable-service";

export const GET = handleRoute(async (req: NextRequest, { params }) => {
  const session = await authenticateRequest(req);
  const departmentId = params.id as string;

  requireDepartment(session, departmentId);

  return memoryCache.getOrSet(`dept:queue:${departmentId}`, 2, async () => {
    const department = await prisma.department.findUniqueOrThrow({
      where: { id: departmentId },
      include: {
        counters: {
          orderBy: { label: "asc" },
        },
        tokens: {
          where: {
            state: { in: [TokenState.WAITING, TokenState.CALLED, TokenState.IN_SERVICE] },
          },
          include: {
            counter: true,
            waitEstimate: true,
            visit: true,
          },
          orderBy: [{ createdAt: "asc" }, { seq: "asc" }],
        },
      },
    });

    // Compute paired timetables for all distinct specialties in this department
    const distinctSpecialties = Array.from(
      new Set(
        department.counters
          .map((c) => c.specialty)
          .filter((s): s is string => Boolean(s))
      )
    );

    const pairedTimetables: Record<string, any> = {};
    for (const spec of distinctSpecialties) {
      try {
        const tt = await TimetableService.getSpecialtyTimetable(departmentId, spec);
        pairedTimetables[spec] = tt;
      } catch (err) {
        console.warn(`Failed to generate timetable for ${spec}:`, err);
      }
    }

    return {
      ...department,
      pairedTimetables,
    };
  });
});
