import type { ExpensePayment } from "./types";

/** What one payer put in, as typed. `null` means the field was left blank. */
export type PaymentEntry = { userId: string; amountPaise: number | null };

export type PaymentPlan =
  /** Everything adds up. `restUserId` is the payer whose blank field took the remainder. */
  | { status: "ok"; payments: ExpensePayment[]; restUserId: string | null }
  /** The amounts entered come to less than the total. */
  | { status: "short"; missingPaise: number }
  /** The amounts entered come to more than the total (or leave nothing for the blank one). */
  | { status: "over"; extraPaise: number }
  /** Two or more payers still have no amount. */
  | { status: "incomplete" }
  /** Nobody is picked as a payer. */
  | { status: "none" };

/**
 * Works out who paid what for one expense.
 *
 * One payer simply pays the whole amount. With several, each has an amount —
 * and exactly one may be left blank, in which case that person covers whatever
 * is left ("I'll pay the rest").
 */
export function planPayments(totalPaise: number, entries: PaymentEntry[]): PaymentPlan {
  if (entries.length === 0) return { status: "none" };
  if (entries.length === 1) {
    return {
      status: "ok",
      payments: [{ userId: entries[0]!.userId, amountPaise: totalPaise }],
      restUserId: null,
    };
  }

  const blanks = entries.filter((entry) => entry.amountPaise === null);
  if (blanks.length > 1) return { status: "incomplete" };

  const entered = entries.reduce((sum, entry) => sum + (entry.amountPaise ?? 0), 0);
  const left = totalPaise - entered;
  const rest = blanks[0];

  if (rest) {
    // Someone has to actually pay something to count as a payer.
    if (left <= 0) return { status: "over", extraPaise: entered - totalPaise };
    return {
      status: "ok",
      payments: entries.map((entry) => ({
        userId: entry.userId,
        amountPaise: entry.amountPaise ?? left,
      })),
      restUserId: rest.userId,
    };
  }
  if (left > 0) return { status: "short", missingPaise: left };
  if (left < 0) return { status: "over", extraPaise: entered - totalPaise };
  return {
    status: "ok",
    payments: entries.map((entry) => ({ userId: entry.userId, amountPaise: entry.amountPaise! })),
    restUserId: null,
  };
}
