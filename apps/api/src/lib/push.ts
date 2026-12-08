import { formatINR, type PushData } from "@repo/shared";
import { prisma } from "../db";

/** One notification for one phone. */
export type PushMessage = {
  /** The phone's push token. */
  to: string;
  title: string;
  body: string;
  /** Tells the app which screen to open when the notification is tapped. */
  data: PushData;
};

/** Delivers notifications. Swapped for a recorder in tests. */
export type PushSender = (messages: PushMessage[]) => Promise<void>;

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo accepts at most this many notifications per request. */
const BATCH_SIZE = 100;

type ExpoTicket = { status: "ok" } | { status: "error"; message?: string; details?: { error?: string } };

/** Sends notifications through Expo's push service, which passes them on to Apple and Google. */
export const expoPushSender: PushSender = async (messages) => {
  for (let start = 0; start < messages.length; start += BATCH_SIZE) {
    const batch = messages.slice(start, start + BATCH_SIZE);
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        // Only needed if "enhanced security" is switched on for the Expo project.
        ...(process.env.EXPO_ACCESS_TOKEN
          ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
          : {}),
      },
      body: JSON.stringify(
        batch.map((message) => ({ ...message, sound: "default", channelId: "default" })),
      ),
    });
    if (!response.ok) {
      throw new Error(`Expo push service answered ${response.status}`);
    }

    // One ticket comes back per notification, in the same order. A phone that
    // has uninstalled the app is reported here; forget its token so we stop trying.
    const { data: tickets } = (await response.json()) as { data: ExpoTicket[] };
    const gone = batch
      .filter((_, index) => {
        const ticket = tickets[index];
        return ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered";
      })
      .map((message) => message.to);
    if (gone.length > 0) {
      await prisma.pushToken.deleteMany({ where: { token: { in: gone } } });
    }
  }
};

/**
 * Tells everyone else on the trip that an expense was added. The person who
 * added it is not notified: they already know.
 */
export async function notifyExpenseAdded(
  sendPush: PushSender,
  expense: { id: string; tripId: string; description: string; amountPaise: number },
  addedById: string,
): Promise<void> {
  const trip = await prisma.trip.findUnique({
    where: { id: expense.tripId },
    select: {
      name: true,
      members: {
        where: { status: "approved" },
        select: { userId: true, user: { select: { name: true, pushTokens: { select: { token: true } } } } },
      },
    },
  });
  if (!trip) return;

  const addedBy = trip.members.find((member) => member.userId === addedById)?.user.name ?? "Someone";
  const messages: PushMessage[] = trip.members
    .filter((member) => member.userId !== addedById)
    .flatMap((member) => member.user.pushTokens)
    .map(({ token }) => ({
      to: token,
      title: trip.name,
      body: `${addedBy} added ${expense.description} · ${formatINR(expense.amountPaise)}`,
      data: { type: "expense-added", tripId: expense.tripId, expenseId: expense.id },
    }));
  if (messages.length > 0) await sendPush(messages);
}
