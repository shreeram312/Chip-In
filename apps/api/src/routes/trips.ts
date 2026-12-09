import {
  createTripSchema,
  MAX_PHOTO_BYTES,
  tripPhotoSchema,
  joinTripSchema,
  memberDecisionSchema,
  type JoinResponse,
  type TripDetail,
  type TripMember,
  type TripSummary,
} from "@repo/shared";
import { Router, type Request } from "express";
import { randomUUID } from "node:crypto";
import { isUniqueViolation, prisma } from "../db";
import { HttpError } from "../lib/http-error";
import { requireApprovedMember, uuidParam } from "../lib/membership";
import type { PhotoStore } from "../lib/photos";
import { notifyJoinApproved, notifyJoinRequest, type PushSender } from "../lib/push";
import { generateTripCode } from "../lib/trip-code";
import { requireAuth } from "../middleware/auth";

export const tripsRouter = Router();

function photoStoreOf(req: Request): PhotoStore | null {
  return (req.app.locals.photoStore as PhotoStore | null | undefined) ?? null;
}

function photoUrl(store: PhotoStore | null, key: string | null): string | null {
  return store && key ? store.publicUrl(key) : null;
}
tripsRouter.use(requireAuth);

/** Every trip I am in or have asked to join. */
tripsRouter.get("/", async (req, res) => {
  const memberships = await prisma.tripMember.findMany({
    where: { userId: req.userId },
    orderBy: { requestedAt: "desc" },
    include: {
      trip: {
        include: {
          owner: { select: { name: true } },
          members: { select: { status: true } },
        },
      },
    },
  });

  const approvedTripIds = memberships.filter((m) => m.status === "approved").map((m) => m.tripId);
  const totals = await prisma.expense.groupBy({
    by: ["tripId"],
    where: { tripId: { in: approvedTripIds } },
    _sum: { amountPaise: true },
  });
  const totalByTrip = new Map(totals.map((t) => [t.tripId, t._sum.amountPaise ?? 0]));

  const trips: TripSummary[] = memberships.map(({ trip, status, role }) => {
    const approved = status === "approved";
    return {
      id: trip.id,
      name: trip.name,
      code: approved ? trip.code : null,
      ownerId: trip.ownerId,
      ownerName: trip.owner.name,
      photoUrl: approved ? photoUrl(photoStoreOf(req), trip.photoKey) : null,
      myStatus: status,
      myRole: role,
      memberCount: trip.members.filter((m) => m.status === "approved").length,
      totalPaise: approved ? (totalByTrip.get(trip.id) ?? 0) : 0,
      pendingCount:
        role === "owner" ? trip.members.filter((m) => m.status === "pending").length : 0,
      createdAt: trip.createdAt.toISOString(),
    };
  });
  res.json(trips);
});

/** Create a trip. The creator becomes its owner and gets the code to share. */
tripsRouter.post("/", async (req, res) => {
  const input = createTripSchema.parse(req.body);
  // Codes are random, so a clash is very unlikely; retry a few times if it happens.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const trip = await prisma.trip.create({
        data: {
          name: input.name,
          code: generateTripCode(),
          ownerId: req.userId,
          members: {
            create: { userId: req.userId, role: "owner", status: "approved", decidedAt: new Date() },
          },
        },
      });
      res.status(201).json(await loadTripDetail(trip.id, "owner", photoStoreOf(req)));
      return;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new HttpError(500, "Could not create the trip. Please try again");
});

/** Ask to join a trip with its code. The owner has to approve before you get in. */
tripsRouter.post("/join", async (req, res) => {
  const { code } = joinTripSchema.parse(req.body);
  const trip = await prisma.trip.findUnique({ where: { code } });
  if (!trip) throw new HttpError(404, "No trip found with that code. Check it and try again");

  const key = { tripId_userId: { tripId: trip.id, userId: req.userId } };
  const existing = await prisma.tripMember.findUnique({ where: key });
  if (existing?.status === "approved") throw new HttpError(409, "You are already in this trip");
  if (existing?.status === "rejected") {
    // Asking again after being declined puts the request back in front of the owner.
    await prisma.tripMember.update({
      where: key,
      data: { status: "pending", requestedAt: new Date(), decidedAt: null },
    });
  } else if (!existing) {
    await prisma.tripMember.create({ data: { tripId: trip.id, userId: req.userId } });
  }
  const body: JoinResponse = { tripId: trip.id, tripName: trip.name, status: "pending" };
  res.status(existing ? 200 : 201).json(body);

  // Tell the creator someone is waiting. After the reply, so a slow push
  // service never delays joining.
  if (existing?.status !== "pending") {
    notifyJoinRequest(req.app.locals.sendPush as PushSender, trip, req.userId).catch((error) => {
      console.error("Could not send join request notification", error);
    });
  }
});

tripsRouter.get("/:tripId", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const role = await requireApprovedMember(tripId, req.userId);
  res.json(await loadTripDetail(tripId, role, photoStoreOf(req)));
});

/** Recognises the file types a cover photo may be, from the file's first bytes. */
function imageType(bytes: Buffer): "image/jpeg" | "image/png" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  return null;
}

/** The person who created the trip sets or replaces its cover photo. */
tripsRouter.put("/:tripId/photo", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const role = await requireApprovedMember(tripId, req.userId);
  if (role !== "owner") throw new HttpError(403, "Only the person who created the trip can change its photo");
  const store = photoStoreOf(req);
  if (!store) throw new HttpError(503, "Trip photos are not available right now");

  const { imageBase64 } = tripPhotoSchema.parse(req.body);
  const bytes = Buffer.from(imageBase64, "base64");
  if (bytes.length === 0) throw new HttpError(400, "That photo could not be read");
  if (bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, "That photo is too large. Pick a smaller one");
  const contentType = imageType(bytes);
  if (!contentType) throw new HttpError(400, "Pick a JPEG or PNG photo");

  const key = `trips/${tripId}/${randomUUID()}.${contentType === "image/png" ? "png" : "jpg"}`;
  await store.put(key, bytes, contentType);
  const previous = await prisma.trip.findUnique({ where: { id: tripId }, select: { photoKey: true } });
  await prisma.trip.update({ where: { id: tripId }, data: { photoKey: key } });
  // The old photo is no longer used. If removing it fails, it is only left over.
  if (previous?.photoKey) await store.delete(previous.photoKey).catch(() => {});

  res.json(await loadTripDetail(tripId, role, store));
});

/** The person who created the trip removes its cover photo. */
tripsRouter.delete("/:tripId/photo", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const role = await requireApprovedMember(tripId, req.userId);
  if (role !== "owner") throw new HttpError(403, "Only the person who created the trip can change its photo");
  const store = photoStoreOf(req);

  const previous = await prisma.trip.findUnique({ where: { id: tripId }, select: { photoKey: true } });
  await prisma.trip.update({ where: { id: tripId }, data: { photoKey: null } });
  if (previous?.photoKey && store) await store.delete(previous.photoKey).catch(() => {});

  res.json(await loadTripDetail(tripId, role, store));
});

/** The owner approves or rejects someone who asked to join. */
tripsRouter.post("/:tripId/members/:userId", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const userId = uuidParam(req.params.userId, "Request");
  const { action } = memberDecisionSchema.parse(req.body);

  const role = await requireApprovedMember(tripId, req.userId);
  if (role !== "owner") throw new HttpError(403, "Only the person who created the trip can do this");

  const { count } = await prisma.tripMember.updateMany({
    where: { tripId, userId, status: "pending" },
    data: { status: action === "approve" ? "approved" : "rejected", decidedAt: new Date() },
  });
  if (count === 0) throw new HttpError(404, "This request was already handled");
  res.json(await loadTripDetail(tripId, role, photoStoreOf(req)));

  // Tell the person they are in. Nothing is sent when a request is declined.
  if (action === "approve") {
    notifyJoinApproved(req.app.locals.sendPush as PushSender, tripId, userId).catch((error) => {
      console.error("Could not send join approved notification", error);
    });
  }
});

async function loadTripDetail(
  tripId: string,
  myRole: TripDetail["myRole"],
  store: PhotoStore | null,
): Promise<TripDetail> {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      members: {
        where: { status: { in: ["approved", "pending"] } },
        orderBy: { requestedAt: "asc" },
        include: { user: { select: { name: true, avatarSeed: true, avatarLook: true } } },
      },
    },
  });
  if (!trip) throw new HttpError(404, "Trip not found");

  const toMember = (m: (typeof trip.members)[number]): TripMember => ({
    userId: m.userId,
    name: m.user.name,
    avatarSeed: m.user.avatarSeed,
    avatarLook: m.user.avatarLook,
    role: m.role,
    status: m.status,
  });
  return {
    id: trip.id,
    name: trip.name,
    code: trip.code,
    ownerId: trip.ownerId,
    photoUrl: photoUrl(store, trip.photoKey),
    myRole,
    createdAt: trip.createdAt.toISOString(),
    members: trip.members.filter((m) => m.status === "approved").map(toMember),
    pendingRequests:
      myRole === "owner" ? trip.members.filter((m) => m.status === "pending").map(toMember) : [],
  };
}
