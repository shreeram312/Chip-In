import {
  computeSettlements,
  expenseInputSchema,
  splitEqually,
  type Balance,
  type Expense,
  type ExpenseInput,
  type TripBalances,
} from "@repo/shared";
import { Router } from "express";
import { prisma } from "../db";
import { HttpError } from "../lib/http-error";
import { approvedMemberIds, requireApprovedMember, uuidParam } from "../lib/membership";
import { notifyExpenseAdded, type PushSender } from "../lib/push";
import { requireAuth } from "../middleware/auth";

// Mounted at /trips, alongside the trip routes.
export const expensesRouter = Router();
expensesRouter.use(requireAuth);

const expenseInclude = {
  // Whoever put in the most comes first.
  payments: { select: { userId: true, amountPaise: true }, orderBy: { amountPaise: "desc" } },
  shares: { select: { userId: true, sharePaise: true } },
} as const;

type ExpenseRow = NonNullable<
  Awaited<ReturnType<typeof prisma.expense.findFirst<{ include: typeof expenseInclude }>>>
>;

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    tripId: row.tripId,
    description: row.description,
    amountPaise: row.amountPaise,
    payments: row.payments,
    spentOn: row.spentOn.toISOString().slice(0, 10),
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    shares: row.shares,
  };
}

/** "2026-12-28" -> Date at UTC midnight, rejecting dates that do not exist (Feb 31). */
function parseSpentOn(value: string | undefined): Date {
  if (!value) return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, "That date does not exist");
  }
  return date;
}

/** Everyone who paid and everyone sharing the expense have to be approved members of the trip. */
async function assertPeopleAreMembers(tripId: string, input: ExpenseInput) {
  const members = await approvedMemberIds(tripId);
  if (!input.payments.every((payment) => members.has(payment.userId))) {
    throw new HttpError(400, "Everyone who paid must be a member of this trip");
  }
  if (!input.participantIds.every((id) => members.has(id))) {
    throw new HttpError(400, "Everyone sharing an expense must be a member of this trip");
  }
}

expensesRouter.get("/:tripId/expenses", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  await requireApprovedMember(tripId, req.userId);
  const rows = await prisma.expense.findMany({
    where: { tripId },
    orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
    include: expenseInclude,
  });
  res.json(rows.map(toExpense));
});

expensesRouter.post("/:tripId/expenses", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  await requireApprovedMember(tripId, req.userId);
  const input = expenseInputSchema.parse(req.body);
  await assertPeopleAreMembers(tripId, input);

  const row = await prisma.expense.create({
    data: {
      tripId,
      description: input.description,
      amountPaise: input.amountPaise,
      spentOn: parseSpentOn(input.spentOn),
      createdById: req.userId,
      payments: { create: input.payments },
      shares: { create: splitEqually(input.amountPaise, input.participantIds) },
    },
    include: expenseInclude,
  });
  res.status(201).json(toExpense(row));

  // Tell the others on the trip. This happens after the reply has gone out, so
  // a slow or failing push service never delays or breaks adding an expense.
  const sendPush = req.app.locals.sendPush as PushSender;
  notifyExpenseAdded(sendPush, row, req.userId).catch((error) => {
    console.error("Could not send expense notifications", error);
  });
});

/**
 * An expense can be changed or removed by whoever added it, anyone who paid
 * towards it, or the trip owner — nobody else, so the record stays trustworthy.
 */
async function loadEditableExpense(tripId: string, expenseId: string, userId: string) {
  const role = await requireApprovedMember(tripId, userId);
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, tripId },
    include: { payments: { select: { userId: true } } },
  });
  if (!expense) throw new HttpError(404, "Expense not found");
  const allowed =
    role === "owner" ||
    expense.createdById === userId ||
    expense.payments.some((payment) => payment.userId === userId);
  if (!allowed) {
    throw new HttpError(403, "Only the person who added or paid this, or the trip owner, can change it");
  }
  return expense;
}

expensesRouter.put("/:tripId/expenses/:expenseId", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const expenseId = uuidParam(req.params.expenseId, "Expense");
  const existing = await loadEditableExpense(tripId, expenseId, req.userId);
  const input = expenseInputSchema.parse(req.body);
  await assertPeopleAreMembers(tripId, input);

  const row = await prisma.expense.update({
    where: { id: expenseId },
    data: {
      description: input.description,
      amountPaise: input.amountPaise,
      spentOn: input.spentOn ? parseSpentOn(input.spentOn) : existing.spentOn,
      // Replace who paid and the split: the old rows go and the new ones are
      // written in the same transaction.
      payments: { deleteMany: {}, create: input.payments },
      shares: {
        deleteMany: {},
        create: splitEqually(input.amountPaise, input.participantIds),
      },
    },
    include: expenseInclude,
  });
  res.json(toExpense(row));
});

expensesRouter.delete("/:tripId/expenses/:expenseId", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  const expenseId = uuidParam(req.params.expenseId, "Expense");
  await loadEditableExpense(tripId, expenseId, req.userId);
  await prisma.expense.delete({ where: { id: expenseId } });
  res.status(204).end();
});

/** Who paid how much, what each person's share is, and who should pay whom. */
expensesRouter.get("/:tripId/balances", async (req, res) => {
  const tripId = uuidParam(req.params.tripId, "Trip");
  await requireApprovedMember(tripId, req.userId);

  const [members, paid, shares] = await Promise.all([
    prisma.tripMember.findMany({
      where: { tripId, status: "approved" },
      orderBy: { requestedAt: "asc" },
      include: { user: { select: { name: true } } },
    }),
    prisma.expensePayment.groupBy({
      by: ["userId"],
      where: { expense: { tripId } },
      _sum: { amountPaise: true },
    }),
    prisma.expenseShare.groupBy({
      by: ["userId"],
      where: { expense: { tripId } },
      _sum: { sharePaise: true },
    }),
  ]);
  const paidBy = new Map(paid.map((p) => [p.userId, p._sum.amountPaise ?? 0]));
  const shareOf = new Map(shares.map((s) => [s.userId, s._sum.sharePaise ?? 0]));

  const balances: Balance[] = members.map((m) => {
    const paidPaise = paidBy.get(m.userId) ?? 0;
    const sharePaise = shareOf.get(m.userId) ?? 0;
    return { userId: m.userId, name: m.user.name, paidPaise, sharePaise, netPaise: paidPaise - sharePaise };
  });
  const body: TripBalances = {
    totalPaise: balances.reduce((sum, b) => sum + b.paidPaise, 0),
    balances,
    settlements: computeSettlements(balances),
  };
  res.json(body);
});
