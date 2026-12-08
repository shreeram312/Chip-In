import type { Balance, ExpenseShare, Settlement } from "./types";

/**
 * Split an amount equally between the given people.
 * Any leftover paise (₹100 between 3 = 33.33 + 33.33 + 33.34) go one each to
 * the first few people, so the shares always add up to exactly the amount.
 */
export function splitEqually(amountPaise: number, participantIds: string[]): ExpenseShare[] {
  const ids = [...new Set(participantIds)];
  if (ids.length === 0) throw new Error("An expense needs at least one participant");
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new Error("Amount must be a positive whole number of paise");
  }
  const base = Math.floor(amountPaise / ids.length);
  const remainder = amountPaise - base * ids.length;
  return ids.map((userId, index) => ({
    userId,
    sharePaise: base + (index < remainder ? 1 : 0),
  }));
}

/**
 * Work out the fewest payments that settle everyone up.
 * Repeatedly match whoever owes the most with whoever is owed the most.
 */
export function computeSettlements(
  balances: Pick<Balance, "userId" | "name" | "netPaise">[],
): Settlement[] {
  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ userId: b.userId, name: b.name, left: -b.netPaise }))
    .sort((a, b) => b.left - a.left);
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ userId: b.userId, name: b.name, left: b.netPaise }))
    .sort((a, b) => b.left - a.left);

  const settlements: Settlement[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d]!;
    const creditor = creditors[c]!;
    const amountPaise = Math.min(debtor.left, creditor.left);
    if (amountPaise > 0) {
      settlements.push({
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amountPaise,
      });
    }
    debtor.left -= amountPaise;
    creditor.left -= amountPaise;
    if (debtor.left === 0) d++;
    if (creditor.left === 0) c++;
  }
  return settlements;
}
