import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// A DATABASE_URL that is already set (the test database, CI, a host's dashboard)
// always wins. Otherwise the connection comes from the env files: Neon's
// variables in the repo root's .env.local, then anything in this folder's .env.
const explicitUrl = process.env.DATABASE_URL;
for (const file of ["../../.env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations need a direct connection, not Neon's pooled one.
    // Empty is fine for `prisma generate`, which never connects.
    url: explicitUrl ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
