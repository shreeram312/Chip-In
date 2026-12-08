import assert from "node:assert/strict";
import { test } from "node:test";
import { planPayments } from "./payments";

test("one payer pays the whole amount, whatever was typed", () => {
  assert.deepEqual(planPayments(100000, [{ userId: "a", amountPaise: null }]), {
    status: "ok",
    payments: [{ userId: "a", amountPaise: 100000 }],
    restUserId: null,
  });
});

test("a blank field covers the rest: 'I had 600, you pay the remaining'", () => {
  assert.deepEqual(
    planPayments(100000, [
      { userId: "a", amountPaise: 60000 },
      { userId: "b", amountPaise: null },
    ]),
    {
      status: "ok",
      payments: [
        { userId: "a", amountPaise: 60000 },
        { userId: "b", amountPaise: 40000 },
      ],
      restUserId: "b",
    },
  );
});

test("amounts that are all filled in have to add up exactly", () => {
  const entries = (a: number, b: number) => [
    { userId: "a", amountPaise: a },
    { userId: "b", amountPaise: b },
  ];
  assert.equal(planPayments(100000, entries(60000, 40000)).status, "ok");
  assert.deepEqual(planPayments(100000, entries(60000, 30000)), { status: "short", missingPaise: 10000 });
  assert.deepEqual(planPayments(100000, entries(60000, 50000)), { status: "over", extraPaise: 10000 });
});

test("nothing left for the blank payer is an error, not a zero payment", () => {
  assert.deepEqual(
    planPayments(100000, [
      { userId: "a", amountPaise: 100000 },
      { userId: "b", amountPaise: null },
    ]),
    { status: "over", extraPaise: 0 },
  );
});

test("only one field may be left blank", () => {
  const plan = planPayments(100000, [
    { userId: "a", amountPaise: 20000 },
    { userId: "b", amountPaise: null },
    { userId: "c", amountPaise: null },
  ]);
  assert.deepEqual(plan, { status: "incomplete" });
});

test("nobody picked", () => {
  assert.deepEqual(planPayments(100000, []), { status: "none" });
});
