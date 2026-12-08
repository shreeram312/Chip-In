import assert from "node:assert/strict";
import { test } from "node:test";
import { formatINR, paiseToRupeesInput, parseRupeesToPaise, sanitizeAmountInput } from "./money";
import { computeSettlements, splitEqually } from "./split";

test("splitEqually divides evenly", () => {
  const shares = splitEqually(120000, ["a", "b", "c", "d"]);
  assert.deepEqual(
    shares.map((s) => s.sharePaise),
    [30000, 30000, 30000, 30000],
  );
});

test("splitEqually hands out leftover paise so shares add up exactly", () => {
  const shares = splitEqually(10000, ["a", "b", "c"]);
  assert.deepEqual(
    shares.map((s) => s.sharePaise),
    [3334, 3333, 3333],
  );
  assert.equal(
    shares.reduce((sum, s) => sum + s.sharePaise, 0),
    10000,
  );
});

test("splitEqually ignores duplicate people and rejects empty input", () => {
  assert.equal(splitEqually(500, ["a", "a", "b"]).length, 2);
  assert.throws(() => splitEqually(500, []));
  assert.throws(() => splitEqually(0, ["a"]));
});

test("computeSettlements settles a typical trip", () => {
  // A paid 4000, B paid 0, C paid 800, D paid 0; everything split 4 ways (1200 each)
  const settlements = computeSettlements([
    { userId: "a", name: "A", netPaise: 280000 },
    { userId: "b", name: "B", netPaise: -120000 },
    { userId: "c", name: "C", netPaise: -40000 },
    { userId: "d", name: "D", netPaise: -120000 },
  ]);
  assert.equal(settlements.length, 3);
  assert.ok(settlements.every((s) => s.toUserId === "a"));
  assert.equal(
    settlements.reduce((sum, s) => sum + s.amountPaise, 0),
    280000,
  );
});

test("computeSettlements leaves everyone at zero", () => {
  const balances = [
    { userId: "a", name: "A", netPaise: 5000 },
    { userId: "b", name: "B", netPaise: 2500 },
    { userId: "c", name: "C", netPaise: -4000 },
    { userId: "d", name: "D", netPaise: -3500 },
    { userId: "e", name: "E", netPaise: 0 },
  ];
  const net = new Map(balances.map((b) => [b.userId, b.netPaise]));
  for (const s of computeSettlements(balances)) {
    net.set(s.fromUserId, net.get(s.fromUserId)! + s.amountPaise);
    net.set(s.toUserId, net.get(s.toUserId)! - s.amountPaise);
  }
  assert.deepEqual([...net.values()], [0, 0, 0, 0, 0]);
});

test("computeSettlements returns nothing when everyone is even", () => {
  assert.deepEqual(computeSettlements([{ userId: "a", name: "A", netPaise: 0 }]), []);
});

test("parseRupeesToPaise", () => {
  assert.equal(parseRupeesToPaise("1200"), 120000);
  assert.equal(parseRupeesToPaise("1,200.5"), 120050);
  assert.equal(parseRupeesToPaise("₹ 80.25"), 8025);
  assert.equal(parseRupeesToPaise("0"), null);
  assert.equal(parseRupeesToPaise("12.345"), null);
  assert.equal(parseRupeesToPaise("abc"), null);
  assert.equal(parseRupeesToPaise(""), null);
});

test("formatINR uses Indian grouping", () => {
  assert.equal(formatINR(120000), "₹1,200");
  assert.equal(formatINR(12345678), "₹1,23,456.78");
  assert.equal(formatINR(-4050), "-₹40.50");
  assert.equal(formatINR(0), "₹0");
});

test("paiseToRupeesInput round-trips", () => {
  assert.equal(paiseToRupeesInput(120000), "1200");
  assert.equal(paiseToRupeesInput(120050), "1200.50");
  assert.equal(paiseToRupeesInput(8025), "80.25");
  assert.equal(parseRupeesToPaise(paiseToRupeesInput(8025)), 8025);
});

test("amount fields keep at most two decimals as people type", () => {
  assert.equal(sanitizeAmountInput("12.345"), "12.34");
  assert.equal(sanitizeAmountInput("12.3"), "12.3");
  assert.equal(sanitizeAmountInput("12."), "12.");
  assert.equal(sanitizeAmountInput("12..5"), "12.5");
  assert.equal(sanitizeAmountInput("1.2.3"), "1.23");
  assert.equal(sanitizeAmountInput(".5"), "0.5");
  assert.equal(sanitizeAmountInput("0012"), "12");
  assert.equal(sanitizeAmountInput("1,200"), "1200");
  assert.equal(sanitizeAmountInput("12,5"), "12.5");
  assert.equal(sanitizeAmountInput("₹ 80-"), "80");
  assert.equal(sanitizeAmountInput(""), "");
  assert.equal(parseRupeesToPaise(sanitizeAmountInput("99.999")), 9999);
});

test("a trip code is found in whatever was pasted", async () => {
  const { extractTripCode } = await import("./schemas");
  const invite = "Join my trip “Konkan, December” on Chip In.\n\nTrip code:\nQGSUMU\n\nOpen Chip In → Join with code → paste it.";
  assert.equal(extractTripCode(invite), "QGSUMU");
  assert.equal(extractTripCode("qgsumu"), "QGSUMU");
  assert.equal(extractTripCode("  QGSUMU \n"), "QGSUMU");
  assert.equal(extractTripCode("*QGSUMU*"), "QGSUMU");
  assert.equal(extractTripCode("use code RQRDA2 to join"), "RQRDA2");
  assert.equal(extractTripCode("Join Konkan trip now"), null);
  assert.equal(extractTripCode("hello"), null);
});
