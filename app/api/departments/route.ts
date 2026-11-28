import { NextRequest } from "next/server";
import { handleRoute } from "@/lib/http";
import { authenticateRequest } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";

export const GET = handleRoute(async (req: NextRequest) => {
  await authenticateRequest(req);

  const departments = await prisma.department.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      counters: {
        orderBy: { label: "asc" },
      },
    },
  });

  return departments;
});
