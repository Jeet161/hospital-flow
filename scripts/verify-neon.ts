import { prisma } from "../lib/db";

async function verify() {
  console.log("Connecting to live Neon PostgreSQL database...");
  const depts = await prisma.department.findMany({
    include: { counters: true },
    orderBy: { sortOrder: "asc" },
  });

  console.log(`\nDepartments found (${depts.length}):`);
  for (const d of depts) {
    console.log(`- [${d.code}] ${d.name} (${d.counters.length} counters: ${d.counters.map(c => c.label).join(", ")})`);
  }

  const staff = await prisma.staffUser.findMany({
    select: { username: true, role: true },
    orderBy: { username: "asc" },
  });

  console.log(`\nStaff Accounts found (${staff.length}):`);
  for (const s of staff) {
    console.log(`- ${s.username} (Role: ${s.role})`);
  }

  await prisma.$disconnect();
  console.log("\nLive Neon connection and queries verified successfully!");
}

verify().catch(console.error);
