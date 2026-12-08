import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "./env";
import { Prisma, PrismaClient } from "./generated/prisma/client";

/**
 * Neon's URLs say sslmode=require, which the pg driver already treats as full
 * certificate verification. Saying so explicitly keeps that behaviour across
 * driver upgrades and stops the driver warning about it on every start.
 */
function withVerifiedSsl(connectionString: string): string {
  return connectionString.replace(/([?&]sslmode=)require\b/, "$1verify-full");
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: withVerifiedSsl(env.DATABASE_URL) }),
});

/** True when a write failed because the value has to be unique and is already taken. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
