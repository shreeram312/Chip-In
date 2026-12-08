import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Connection settings that are already set in the environment (by the host
// the API is deployed on, CI, or the test script) always win. Otherwise they
// come from the env files: Neon's variables in the repo root's .env.local, then
// anything in this folder's .env.
const setDirectUrl = process.env.DATABASE_URL_UNPOOLED;
const setUrl = process.env.DATABASE_URL;
for (const file of ["../../.env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

// Migrations need a direct connection, not Neon's pooled one, so the direct
// URL is preferred wherever both are available.
const url =
  setDirectUrl ??
  setUrl ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL ??
  // Empty is fine for `prisma generate`, which never connects.
  "";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: { url },
});
