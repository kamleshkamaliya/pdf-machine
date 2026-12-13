import test from "node:test";
import assert from "node:assert/strict";
import {
  createAIRouter,
  AIRouterError,
} from "../lib/ai-router-core.mjs";

const request = {
  system: "Return a short answer.",
  prompt: "Test request",
};

test("Every provider attempt reserves usage", async () => {
  let reserved = 0;

  const router = createAIRouter([
    {
      name: "Primary",
      enabled: true,
      generate: async () => {
        throw new AIRouterError("Rate limit", 429);
      },
    },
    {
      name: "Fallback",
      enabled: true,
      generate: async () => "Success",
    },
  ], {
    reserveAttempt: async () => { reserved++; },
  });

  await router(request);
  assert.equal(reserved, 2);

  await router(request);
  assert.equal(reserved, 3);
});

test("Exhausted budget prevents provider calls", async () => {
  let calls = 0;

  const router = createAIRouter([
    {
      name: "Primary",
      enabled: true,
      generate: async () => {
        calls++;
        return "Success";
      },
    },
  ], {
    reserveAttempt: async () => {
      throw new AIRouterError("Budget exhausted", 503);
    },
  });

  await assert.rejects(
    () => router(request),
    { status: 503 }
  );

  assert.equal(calls, 0);
});
