import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().min(0).default(4100),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  // Neon Object Storage, for trip photos. Without these the API still runs and
  // only photo uploads are turned off.
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_REGION: z.string().min(1).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
  console.error(`Invalid environment. Copy apps/api/.env.example to apps/api/.env\n${problems.join("\n")}`);
  process.exit(1);
}

export const env = parsed.data;
