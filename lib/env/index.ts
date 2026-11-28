import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  HOSPITAL_TIMEZONE: z.string().default("Asia/Kolkata"),
  DEMO_MODE: z.string().transform((v) => v === "true").default("false"),
  ENABLE_PREDICTION_MODEL: z.string().transform((v) => v === "true").default("false"),
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters long"),
  PORT: z.string().default("3000"),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.format();
    console.error("❌ Invalid environment variables:", JSON.stringify(formatted, null, 2));
    throw new Error("Invalid environment configuration. Check .env against .env.example");
  }
  return parsed.data;
}

export const env = loadEnv();
