import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import dotenv from "dotenv";

dotenv.config();

neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function addEmergencyDoctorColumns() {
  const client = await pool.connect();
  try {
    await client.query('ALTER TABLE "counters" ADD COLUMN IF NOT EXISTS "specialty" TEXT;');
    await client.query('ALTER TABLE "counters" ADD COLUMN IF NOT EXISTS "onEmergencyLeave" BOOLEAN NOT NULL DEFAULT false;');
    await client.query('ALTER TABLE "visits" ADD COLUMN IF NOT EXISTS "treatmentReason" TEXT;');
    await client.query('ALTER TABLE "tokens" ADD COLUMN IF NOT EXISTS "assignedDoctorName" TEXT;');
    await client.query('ALTER TABLE "tokens" ADD COLUMN IF NOT EXISTS "treatmentNotes" TEXT;');
    console.log("Emergency doctor columns added successfully!");
  } finally {
    client.release();
    await pool.end();
  }
}

addEmergencyDoctorColumns().catch(console.error);
