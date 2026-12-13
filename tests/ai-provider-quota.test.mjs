import test from "node:test";
import assert from "node:assert/strict";

import {
  createProviderBudget,
  ProviderQuotaError,
} from "../lib/ai-provider-quota.mjs";

import {
  createAIRouter,
} from "../lib/ai-router-core.mjs";

test("Provider budget reservation succeeds", async () => {
  const prisma = {
    $queryRaw: async () => [{ count: 1 }],
  };

  const reserve = createProviderBudget(prisma, {
    primary: 100,
  });

  assert.equal(await reserve("primary"), 1);
});

test("Exhausted provider budget is rejected", async () => {
  const prisma = {
    $queryRaw: async () => [],
  };

  const reserve = createProviderBudget(prisma, {
    primary: 100,
  });

  await assert.rejects(
    () => reserve("primary"),
    { code: "PROVIDER_BUDGET_EXHAUSTED" }
  );
});

test("Provider budget exhaustion triggers fallback", async () => {
  let primaryCalls = 0;

  const router = createAIRouter([
    {
      name: "primary",
      enabled: true,
      generate: async () => {
        primaryCalls++;
        return "Primary";
      },
    },
    {
      name: "secondary",
      enabled: true,
      generate: async () => "Fallback",
    },
  ], {
    reserveAttempt: async (name) => {
      if (name === "primary") {
        throw new ProviderQuotaError();
      }
    },
  });

  const result = await router({
    system: "Return a short answer.",
    prompt: "Test request",
  });

  assert.equal(result, "Fallback");
  assert.equal(primaryCalls, 0);
});
