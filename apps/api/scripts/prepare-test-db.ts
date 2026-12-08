// Brings the test database's tables up to date before the tests run.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync(".env.test")) {
  console.error(
    "apps/api/.env.test is missing. Copy .env.test.example to .env.test and fill in the\n" +
      "connection string of the Neon `test` branch (see the README, \"Tests\").",
  );
  process.exit(1);
}
process.loadEnvFile(".env.test");
// Migrations prefer a direct-connection URL when one is set. Make sure a stray
// one in the shell can never send the test migrations to a real database.
const env = { ...process.env };
delete env.DATABASE_URL_UNPOOLED;
execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], { stdio: "inherit", env });
