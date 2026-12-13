import test from "node:test";
import assert from "node:assert/strict";
import { createBudgetManager } from "../lib/ai-budget-manager.mjs";

test("Both budgets are reserved", async () => {
  let calls = 0;

  const prisma = {
    $transaction: async (run) => run({
      $queryRaw: async () => {
        calls++;
        return [{ count: 1 }];
      },
    }),
  };

  const reserve = createBudgetManager(prisma, {
    globalLimit: 100,
    providerLimits: { primary: 20 },
  });

  assert.deepEqual(await reserve("primary"), {
    providerCount: 1,
    globalCount: 1,
  });

  assert.equal(calls, 2);
});

test("Exhausted provider skips global reservation", async () => {
  let calls = 0;

  const prisma = {
    $transaction: async (run) => run({
      $queryRaw: async () => {
        calls++;
        return [];
      },
    }),
  };

  const reserve = createBudgetManager(prisma, {
    globalLimit: 100,
    providerLimits: { primary: 20 },
  });

  await assert.rejects(
    () => reserve("primary"),
    { code: "PROVIDER_BUDGET_EXHAUSTED" }
  );

  assert.equal(calls, 1);
});

test("Exhausted global budget rejects reservation", async () => {
  let calls = 0;

  const prisma = {
    $transaction: async (run) => run({
      $queryRaw: async () => {
        calls++;
        return calls === 1 ? [{ count: 1 }] : [];
      },
    }),
  };

  const reserve = createBudgetManager(prisma, {
    globalLimit: 100,
    providerLimits: { primary: 20 },
  });

  await assert.rejects(
    () => reserve("primary"),
    { status: 503 }
  );

  assert.equal(calls, 2);
});
