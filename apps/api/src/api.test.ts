// End-to-end tests: a real server, a real (test) database, requests over HTTP.
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import type {
  AuthResponse,
  Expense,
  JoinResponse,
  TripBalances,
  TripDetail,
  TripSummary,
} from "@repo/shared";
import { createApp } from "./app";
import { prisma } from "./db";
import type { PhotoStore } from "./lib/photos";
import type { PushMessage } from "./lib/push";

let baseUrl = "";
let close: () => Promise<void>;
/** Every notification the server tried to send, instead of really sending it. */
const sentPushes: PushMessage[] = [];
/** Trip photos, kept in memory instead of in real storage. */
const storedPhotos = new Map<string, string>();
const memoryPhotoStore: PhotoStore = {
  async put(key, _bytes, contentType) {
    storedPhotos.set(key, contentType);
  },
  async delete(key) {
    storedPhotos.delete(key);
  },
  publicUrl: (key) => `https://photos.test/${key}`,
};

before(async () => {
  // These tests delete every row, so they refuse to run anywhere but a database
  // whose name ends in "_test".
  const database = new URL(process.env.DATABASE_URL ?? "postgresql://unset/").pathname;
  assert.match(database, /_test$/, "tests must run against the test database");
  await prisma.$transaction([
    prisma.pushToken.deleteMany(),
    prisma.expenseShare.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.tripMember.deleteMany(),
    prisma.trip.deleteMany(),
    prisma.user.deleteMany(),
  ]);
  const server = createApp({
    sendPush: async (messages) => {
      sentPushes.push(...messages);
    },
    photoStore: memoryPhotoStore,
  }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise((resolve) => server.close(() => resolve()));
});

after(async () => {
  await close();
  await prisma.$disconnect();
});

async function call<T>(
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
}

async function register(name: string) {
  const { status, body } = await call<AuthResponse>("POST", "/auth/register", {
    body: { name, email: `${name.toLowerCase()}@example.com`, password: "secret123" },
  });
  assert.equal(status, 201);
  return body;
}

test("a trip from sign-up to settling up", async (t) => {
  const asha = await register("Asha");
  const bala = await register("Bala");
  const chetan = await register("Chetan");
  const dev = await register("Dev");
  let trip!: TripDetail;

  await t.test("accounts: no duplicate emails, wrong passwords are refused", async () => {
    const duplicate = await call("POST", "/auth/register", {
      body: { name: "Asha Again", email: "ASHA@example.com", password: "secret123" },
    });
    assert.equal(duplicate.status, 409);

    const wrong = await call("POST", "/auth/login", {
      body: { email: "asha@example.com", password: "not-it" },
    });
    assert.equal(wrong.status, 401);

    const right = await call<AuthResponse>("POST", "/auth/login", {
      body: { email: " Asha@Example.com ", password: "secret123" },
    });
    assert.equal(right.status, 200);
    assert.equal(right.body.user.id, asha.user.id);

    assert.equal((await call("GET", "/trips")).status, 401);
  });

  await t.test("everyone gets an avatar and can shuffle to another", async () => {
    // Two new people do not get the same avatar.
    assert.match(asha.user.avatarSeed, /^[A-Za-z0-9-]{4,64}$/);
    assert.notEqual(asha.user.avatarSeed, bala.user.avatarSeed);
    // Avatars are drawn as a man unless the person says otherwise when signing up.
    assert.equal(asha.user.avatarLook, "man");
    const eve = await call<AuthResponse>("POST", "/auth/register", {
      body: { name: "Eve", email: "eve@example.com", password: "secret123", avatarLook: "woman" },
    });
    assert.equal(eve.body.user.avatarLook, "woman");

    const shuffled = await call<AuthResponse["user"]>("PUT", "/auth/me/avatar", {
      token: dev.token,
      body: { avatarSeed: "k3x9q2m7ab", avatarLook: "woman" },
    });
    assert.equal(shuffled.status, 200);
    assert.equal(shuffled.body.avatarSeed, "k3x9q2m7ab");
    assert.equal(shuffled.body.avatarLook, "woman");

    // It sticks, and it is what the person sees the next time they log in.
    const me = await call<AuthResponse["user"]>("GET", "/auth/me", { token: dev.token });
    assert.equal(me.body.avatarSeed, "k3x9q2m7ab");
    assert.equal(me.body.avatarLook, "woman");

    const change = (body: unknown, token?: string) => call("PUT", "/auth/me/avatar", { token, body });
    assert.equal((await change({ avatarSeed: "<svg>", avatarLook: "man" }, dev.token)).status, 400);
    assert.equal((await change({ avatarSeed: "abcd1234", avatarLook: "robot" }, dev.token)).status, 400);
    assert.equal((await change({ avatarSeed: "abcd1234", avatarLook: "man" })).status, 401);
  });

  await t.test("the creator owns the trip and gets a code to share", async () => {
    const created = await call<TripDetail>("POST", "/trips", {
      token: asha.token,
      body: { name: "Konkan 2026" },
    });
    assert.equal(created.status, 201);
    trip = created.body;
    assert.equal(trip.myRole, "owner");
    assert.match(trip.code, /^[A-Z2-9]{6}$/);
    assert.deepEqual(trip.members.map((m) => m.name), ["Asha"]);
    // Friends see each other's avatars through the trip's member list.
    assert.equal(trip.members[0]?.avatarSeed, asha.user.avatarSeed);
    assert.equal(trip.members[0]?.avatarLook, "man");
  });

  await t.test("joining with the code waits for the owner's approval", async () => {
    const wrongCode = await call("POST", "/trips/join", { token: bala.token, body: { code: "ZZZZZ9" } });
    assert.equal(wrongCode.status, 404);

    // Lower-case and padded, the way people actually type codes.
    const joined = await call<JoinResponse>("POST", "/trips/join", {
      token: bala.token,
      body: { code: ` ${trip.code.toLowerCase()} ` },
    });
    assert.equal(joined.status, 201);
    assert.equal(joined.body.status, "pending");

    // Until approved: the trip is listed as pending, but nothing inside is visible.
    const balasTrips = await call<TripSummary[]>("GET", "/trips", { token: bala.token });
    assert.equal(balasTrips.body[0]?.myStatus, "pending");
    assert.equal(balasTrips.body[0]?.code, null);
    assert.equal((await call("GET", `/trips/${trip.id}`, { token: bala.token })).status, 404);
    assert.equal((await call("GET", `/trips/${trip.id}/expenses`, { token: bala.token })).status, 404);

    const ownersView = await call<TripSummary[]>("GET", "/trips", { token: asha.token });
    assert.equal(ownersView.body[0]?.pendingCount, 1);
  });

  await t.test("only the owner approves or rejects", async () => {
    await call("POST", "/trips/join", { token: chetan.token, body: { code: trip.code } });
    await call("POST", "/trips/join", { token: dev.token, body: { code: trip.code } });

    const approveBala = await call<TripDetail>("POST", `/trips/${trip.id}/members/${bala.user.id}`, {
      token: asha.token,
      body: { action: "approve" },
    });
    assert.equal(approveBala.status, 200);

    // Bala is a member now, but not the owner.
    const balaTries = await call("POST", `/trips/${trip.id}/members/${chetan.user.id}`, {
      token: bala.token,
      body: { action: "approve" },
    });
    assert.equal(balaTries.status, 403);

    await call("POST", `/trips/${trip.id}/members/${chetan.user.id}`, {
      token: asha.token,
      body: { action: "approve" },
    });
    const rejectDev = await call<TripDetail>("POST", `/trips/${trip.id}/members/${dev.user.id}`, {
      token: asha.token,
      body: { action: "reject" },
    });
    assert.deepEqual(rejectDev.body.members.map((m) => m.name), ["Asha", "Bala", "Chetan"]);
    assert.deepEqual(rejectDev.body.pendingRequests, []);
    assert.equal((await call("GET", `/trips/${trip.id}`, { token: dev.token })).status, 404);

    const again = await call("POST", `/trips/${trip.id}/members/${dev.user.id}`, {
      token: asha.token,
      body: { action: "approve" },
    });
    assert.equal(again.status, 404);

    const alreadyIn = await call("POST", "/trips/join", { token: bala.token, body: { code: trip.code } });
    assert.equal(alreadyIn.status, 409);
  });

  let hotel!: Expense;
  await t.test("expenses split equally between the people picked", async () => {
    // ₹100 between three people: the odd paisa has to land somewhere.
    const lunch = await call<Expense>("POST", `/trips/${trip.id}/expenses`, {
      token: asha.token,
      body: {
        description: "Lunch",
        amountPaise: 10000,
        payments: [{ userId: asha.user.id, amountPaise: 10000 }],
        participantIds: [asha.user.id, bala.user.id, chetan.user.id],
        spentOn: "2026-12-28",
      },
    });
    assert.equal(lunch.status, 201);
    assert.deepEqual(lunch.body.shares.map((s) => s.sharePaise).sort(), [3333, 3333, 3334]);
    assert.equal(lunch.body.spentOn, "2026-12-28");

    // Chetan was not part of this one.
    const created = await call<Expense>("POST", `/trips/${trip.id}/expenses`, {
      token: bala.token,
      body: {
        description: "Hotel",
        amountPaise: 600000,
        payments: [{ userId: bala.user.id, amountPaise: 600000 }],
        participantIds: [asha.user.id, bala.user.id],
        spentOn: "2026-12-29",
      },
    });
    hotel = created.body;
    assert.deepEqual(
      hotel.shares.map((s) => s.userId).sort(),
      [asha.user.id, bala.user.id].sort(),
    );

    const list = await call<Expense[]>("GET", `/trips/${trip.id}/expenses`, { token: chetan.token });
    assert.deepEqual(list.body.map((e) => e.description), ["Hotel", "Lunch"]);
  });

  await t.test("bad expenses are refused", async () => {
    const base = {
      description: "Scooter",
      amountPaise: 50000,
      payments: [{ userId: asha.user.id, amountPaise: 50000 }],
      participantIds: [asha.user.id],
    };
    const paidBy = (...payments: [string, number][]) => ({
      payments: payments.map(([userId, amountPaise]) => ({ userId, amountPaise })),
    });
    const send = (body: unknown) =>
      call("POST", `/trips/${trip.id}/expenses`, { token: asha.token, body });

    assert.equal((await send({ ...base, participantIds: [asha.user.id, dev.user.id] })).status, 400);
    assert.equal((await send({ ...base, ...paidBy([dev.user.id, 50000]) })).status, 400);
    assert.equal((await send({ ...base, participantIds: [] })).status, 400);
    assert.equal((await send({ ...base, amountPaise: 0, payments: [] })).status, 400);
    assert.equal((await send({ ...base, amountPaise: 10.5 })).status, 400);
    // What people paid has to add up to the total, each payer once, each paying something.
    assert.equal((await send({ ...base, ...paidBy([asha.user.id, 30000], [bala.user.id, 10000]) })).status, 400);
    assert.equal((await send({ ...base, ...paidBy([asha.user.id, 30000], [bala.user.id, 30000]) })).status, 400);
    assert.equal((await send({ ...base, ...paidBy([asha.user.id, 25000], [asha.user.id, 25000]) })).status, 400);
    assert.equal((await send({ ...base, ...paidBy([asha.user.id, 50000], [bala.user.id, 0]) })).status, 400);
    assert.equal((await send({ ...base, payments: [] })).status, 400);
    assert.equal((await send({ ...base, spentOn: "2026-02-31" })).status, 400);
    assert.equal((await send({ ...base, description: "  " })).status, 400);
  });

  await t.test("balances say who paid, who owes, and the fewest payments to settle", async () => {
    const { body } = await call<TripBalances>("GET", `/trips/${trip.id}/balances`, {
      token: chetan.token,
    });
    assert.equal(body.totalPaise, 610000);
    const net = Object.fromEntries(body.balances.map((b) => [b.name, b.netPaise]));
    // Asha paid 100, owes a third of lunch + half the hotel. Bala paid 6000. Chetan only ate lunch.
    assert.equal(net.Asha, 10000 - 3334 - 300000);
    assert.equal(net.Bala, 600000 - 3333 - 300000);
    assert.equal(net.Chetan, -3333);
    assert.equal(net.Asha + net.Bala + net.Chetan, 0);
    assert.deepEqual(
      body.settlements.map((s) => `${s.fromName}->${s.toName}:${s.amountPaise}`),
      ["Asha->Bala:293334", "Chetan->Bala:3333"],
    );
  });

  await t.test("two people can pay for one expense between them", async () => {
    // A ₹1,000 dinner: Bala had ₹600 in cash, Chetan covered the remaining ₹400.
    const dinner = await call<Expense>("POST", `/trips/${trip.id}/expenses`, {
      token: bala.token,
      body: {
        description: "Dinner",
        amountPaise: 100000,
        payments: [
          { userId: chetan.user.id, amountPaise: 40000 },
          { userId: bala.user.id, amountPaise: 60000 },
        ],
        participantIds: [asha.user.id, bala.user.id, chetan.user.id],
        spentOn: "2026-12-30",
      },
    });
    assert.equal(dinner.status, 201);
    // Whoever put in the most is listed first.
    assert.deepEqual(dinner.body.payments, [
      { userId: bala.user.id, amountPaise: 60000 },
      { userId: chetan.user.id, amountPaise: 40000 },
    ]);

    const before = await call<TripBalances>("GET", `/trips/${trip.id}/balances`, { token: asha.token });
    const paid = Object.fromEntries(before.body.balances.map((b) => [b.name, b.paidPaise]));
    // Each payer is credited with exactly what they put in, on top of the earlier expenses.
    assert.equal(paid.Bala, 600000 + 60000);
    assert.equal(paid.Chetan, 40000);
    assert.equal(before.body.totalPaise, 610000 + 100000);
    assert.equal(before.body.balances.reduce((sum, b) => sum + b.netPaise, 0), 0);

    // Chetan paid towards it, so he may change it, even though Bala added it.
    const edited = await call<Expense>("PUT", `/trips/${trip.id}/expenses/${dinner.body.id}`, {
      token: chetan.token,
      body: {
        description: "Dinner",
        amountPaise: 100000,
        payments: [{ userId: chetan.user.id, amountPaise: 100000 }],
        participantIds: [asha.user.id, bala.user.id, chetan.user.id],
      },
    });
    assert.equal(edited.status, 200);
    assert.deepEqual(edited.body.payments, [{ userId: chetan.user.id, amountPaise: 100000 }]);

    // Clean up so the tests below see the same trip as before.
    const removed = await call("DELETE", `/trips/${trip.id}/expenses/${dinner.body.id}`, {
      token: chetan.token,
    });
    assert.equal(removed.status, 204);
  });

  await t.test("the trip's creator can give it a cover photo", async () => {
    // The first bytes of a JPEG are enough for the server to recognise one.
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString("base64");
    const setPhoto = (token: string, imageBase64: string) =>
      call<TripDetail>("PUT", `/trips/${trip.id}/photo`, { token, body: { imageBase64 } });

    assert.equal((await setPhoto(bala.token, jpeg)).status, 403, "only the creator");
    assert.equal((await setPhoto(dev.token, jpeg)).status, 404, "not a member");
    assert.equal((await setPhoto(asha.token, Buffer.from("not a photo").toString("base64"))).status, 400);

    const first = await setPhoto(asha.token, jpeg);
    assert.equal(first.status, 200);
    assert.match(first.body.photoUrl ?? "", /^https:\/\/photos\.test\/trips\/[0-9a-f-]+\/[0-9a-f-]+\.jpg$/);
    assert.equal(storedPhotos.size, 1);

    // Members see it in their trip list.
    const balasTrips = await call<TripSummary[]>("GET", "/trips", { token: bala.token });
    assert.equal(balasTrips.body.find((x) => x.id === trip.id)?.photoUrl, first.body.photoUrl);

    // A new photo gets a new address, and the old one is removed from storage.
    const second = await setPhoto(asha.token, jpeg);
    assert.notEqual(second.body.photoUrl, first.body.photoUrl);
    assert.equal(storedPhotos.size, 1);

    const removed = await call<TripDetail>("DELETE", `/trips/${trip.id}/photo`, { token: asha.token });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.photoUrl, null);
    assert.equal(storedPhotos.size, 0);
  });

  await t.test("adding an expense notifies everyone else on the trip", async () => {
    const register = (token: string, pushToken: string) =>
      call("POST", "/push-tokens", { token, body: { token: pushToken } });
    // Asha has two phones. Dev was rejected from the trip, so must hear nothing.
    assert.equal((await register(asha.token, "ExponentPushToken[asha-phone]")).status, 204);
    await register(asha.token, "ExponentPushToken[asha-tablet]");
    await register(bala.token, "ExponentPushToken[bala-phone]");
    await register(chetan.token, "ExponentPushToken[chetan-phone]");
    await register(dev.token, "ExponentPushToken[dev-phone]");
    assert.equal((await register(asha.token, "not-a-token")).status, 400);
    assert.equal((await call("POST", "/push-tokens", { body: { token: "ExponentPushToken[x]" } })).status, 401);

    sentPushes.length = 0;
    const added = await call<Expense>("POST", `/trips/${trip.id}/expenses`, {
      token: bala.token,
      body: {
        description: "Chai",
        amountPaise: 12000,
        payments: [{ userId: bala.user.id, amountPaise: 12000 }],
        participantIds: [asha.user.id, bala.user.id, chetan.user.id],
        spentOn: "2026-12-30",
      },
    });
    assert.equal(added.status, 201);

    // Notifications go out after the reply, so give them a moment to arrive.
    for (let waited = 0; sentPushes.length < 3 && waited < 5000; waited += 50) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    // Everyone on the trip except Bala, who added it; one per phone.
    assert.deepEqual(sentPushes.map((push) => push.to).sort(), [
      "ExponentPushToken[asha-phone]",
      "ExponentPushToken[asha-tablet]",
      "ExponentPushToken[chetan-phone]",
    ]);
    assert.equal(sentPushes[0]?.title, "Konkan 2026");
    assert.equal(sentPushes[0]?.body, "Bala added Chai · ₹120");
    // Enough for the app to open this exact expense when the notification is tapped.
    assert.deepEqual(sentPushes[0]?.data, {
      type: "expense-added",
      tripId: trip.id,
      expenseId: added.body.id,
    });

    // Logging out on a phone stops its notifications; only your own phone can be removed.
    const remove = (token: string, pushToken: string) =>
      call("DELETE", "/push-tokens", { token, body: { token: pushToken } });
    await remove(chetan.token, "ExponentPushToken[asha-phone]");
    assert.equal((await remove(asha.token, "ExponentPushToken[asha-tablet]")).status, 204);
    // A phone handed to someone else moves to the account now logged in on it.
    await register(chetan.token, "ExponentPushToken[bala-phone]");

    sentPushes.length = 0;
    const second = await call<Expense>("POST", `/trips/${trip.id}/expenses`, {
      token: asha.token,
      body: {
        description: "Water",
        amountPaise: 4000,
        payments: [{ userId: asha.user.id, amountPaise: 4000 }],
        participantIds: [asha.user.id],
      },
    });
    for (let waited = 0; sentPushes.length < 2 && waited < 5000; waited += 50) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    // Bala's old phone now belongs to Chetan, so Chetan gets two and Bala none.
    assert.deepEqual(sentPushes.map((push) => push.to).sort(), [
      "ExponentPushToken[bala-phone]",
      "ExponentPushToken[chetan-phone]",
    ]);

    // Clean up so the tests below see the same trip as before.
    for (const expense of [added.body, second.body]) {
      await call("DELETE", `/trips/${trip.id}/expenses/${expense.id}`, { token: asha.token });
    }
  });

  await t.test("the creator hears about join requests, and newcomers hear they are in", async () => {
    const farah = await register("Farah");
    const gopal = await register("Gopal");
    await call("POST", "/push-tokens", { token: asha.token, body: { token: "ExponentPushToken[asha-join]" } });
    await call("POST", "/push-tokens", { token: farah.token, body: { token: "ExponentPushToken[farah-phone]" } });
    await call("POST", "/push-tokens", { token: gopal.token, body: { token: "ExponentPushToken[gopal-phone]" } });
    const waitFor = async (count: number) => {
      for (let waited = 0; sentPushes.length < count && waited < 5000; waited += 50) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    };

    sentPushes.length = 0;
    await call("POST", "/trips/join", { token: farah.token, body: { code: trip.code } });
    await waitFor(1);
    const toAsha = sentPushes.filter((push) => push.to === "ExponentPushToken[asha-join]");
    assert.equal(toAsha.length, 1, "the creator's phone gets the request");
    assert.equal(toAsha[0]?.body, "Farah wants to join. Tap to approve");
    assert.deepEqual(toAsha[0]?.data, { type: "join-request", tripId: trip.id });
    assert.ok(sentPushes.every((push) => push.data.type === "join-request"));

    // Asking again while still waiting does not nag the creator a second time.
    sentPushes.length = 0;
    await call("POST", "/trips/join", { token: farah.token, body: { code: trip.code } });
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(sentPushes.length, 0);

    sentPushes.length = 0;
    await call("POST", `/trips/${trip.id}/members/${farah.user.id}`, {
      token: asha.token,
      body: { action: "approve" },
    });
    await waitFor(1);
    assert.deepEqual(
      sentPushes.map((push) => [push.to, push.body, push.data.type]),
      [["ExponentPushToken[farah-phone]", "Asha let you in. Tap to open the trip", "join-approved"]],
    );

    // Being declined sends nothing.
    sentPushes.length = 0;
    await call("POST", "/trips/join", { token: gopal.token, body: { code: trip.code } });
    await waitFor(1);
    sentPushes.length = 0;
    await call("POST", `/trips/${trip.id}/members/${gopal.user.id}`, {
      token: asha.token,
      body: { action: "reject" },
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(sentPushes.length, 0);
  });

  await t.test("only whoever added or paid it, or the owner, can change an expense", async () => {
    const edit = (token: string, body: unknown) =>
      call<Expense>("PUT", `/trips/${trip.id}/expenses/${hotel.id}`, { token, body });
    const changed = {
      description: "Hotel (2 nights)",
      amountPaise: 900000,
      payments: [{ userId: bala.user.id, amountPaise: 900000 }],
      participantIds: [asha.user.id, bala.user.id, chetan.user.id],
    };

    assert.equal((await edit(chetan.token, changed)).status, 403);
    assert.equal(
      (await call("DELETE", `/trips/${trip.id}/expenses/${hotel.id}`, { token: chetan.token })).status,
      403,
    );

    const edited = await edit(bala.token, changed);
    assert.equal(edited.status, 200);
    assert.equal(edited.body.description, "Hotel (2 nights)");
    assert.deepEqual(edited.body.shares.map((s) => s.sharePaise), [300000, 300000, 300000]);
    assert.equal(edited.body.spentOn, "2026-12-29", "the date is kept when not sent");

    // The owner can remove anything.
    const removed = await call("DELETE", `/trips/${trip.id}/expenses/${hotel.id}`, { token: asha.token });
    assert.equal(removed.status, 204);
    const { body } = await call<TripBalances>("GET", `/trips/${trip.id}/balances`, { token: asha.token });
    assert.equal(body.totalPaise, 10000);
  });
});
