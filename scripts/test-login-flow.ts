import { prisma } from "../lib/db";
import { loginSchema } from "../lib/contracts";
import { verifyPassword, createSession } from "../lib/auth";

async function testLoginRouteDirectly() {
  console.log("Testing login backend directly...");
  const username = "reception";
  const password = "HospitalFlow2026!";

  const user = await prisma.staffUser.findUnique({
    where: { username },
  });

  console.log("Found user:", user ? { id: user.id, username: user.username, role: user.role } : null);

  if (!user) throw new Error("User not found!");

  const isMatch = await verifyPassword(password, user.passwordHash);
  console.log("Password match result:", isMatch);

  console.log("Creating session in database...");
  const sessionResult = await createSession(user);
  console.log("Session created successfully!", {
    expiresAt: sessionResult.expiresAt,
    tokenPrefix: sessionResult.token.substring(0, 20) + "...",
  });

  await prisma.$disconnect();
}

testLoginRouteDirectly().catch(console.error);
