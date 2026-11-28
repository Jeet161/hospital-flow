import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest, requireDepartment } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import { TokenState } from "@/lib/generated/client";
import { memoryCache } from "@/lib/cache";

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

    return department;
  });
});
