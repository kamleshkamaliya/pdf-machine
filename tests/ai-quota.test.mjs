import test from "node:test";
import assert from "node:assert/strict";
import { createAttemptBudget } from "../lib/ai-quota.mjs";

test("Daily usage reservation succeeds", async () => {
  const prisma = {
    $queryRaw: async () => [{ count: 1 }]
  };

  const reserve = createAttemptBudget(prisma);

  assert.equal(await reserve(), 1);
});

test("Exhausted budget returns 503", async () => {
  const prisma = {
    $queryRaw: async () => []
  };

  const reserve = createAttemptBudget(prisma);

  await assert.rejects(
    () => reserve(),
    { status: 503 }
  );
});

test("Invalid usage limit is rejected", () => {
  assert.throws(
    () => createAttemptBudget({}, 0)
  );
});
