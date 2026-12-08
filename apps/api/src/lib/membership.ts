import type { MemberRole } from "@repo/shared";
import { z } from "zod";
import { prisma } from "../db";
import { HttpError } from "./http-error";

const uuid = z.string().uuid();

/** Read a uuid route param; anything else is treated as "no such thing". */
export function uuidParam(value: unknown, what: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new HttpError(404, `${what} not found`);
  return parsed.data;
}

/**
 * Only approved members may see or change a trip. Everyone else gets the same
 * 404 so a trip's existence is not revealed to outsiders.
 */
export async function requireApprovedMember(tripId: string, userId: string): Promise<MemberRole> {
  const membership = await prisma.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId } },
    select: { role: true, status: true },
  });
  if (!membership || membership.status !== "approved") throw new HttpError(404, "Trip not found");
  return membership.role;
}

/** Ids of everyone approved on the trip. */
export async function approvedMemberIds(tripId: string): Promise<Set<string>> {
  const members = await prisma.tripMember.findMany({
    where: { tripId, status: "approved" },
    select: { userId: true },
  });
  return new Set(members.map((m) => m.userId));
}
