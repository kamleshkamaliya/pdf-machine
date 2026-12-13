import test from "node:test";
import assert from "node:assert/strict";
import {
  createAIRouter,
  AIRouterError,
} from "../lib/ai-router-core.mjs";

const names = [
  "google",
  "nvidia",
  "openrouter",
  "mistral",
  "grok",
];

const request = {
  system: "Return a short answer.",
  prompt: "Test request",
};

test("All five providers follow the correct priority", async () => {
  const attempts = [];

  const providers = names.map((name, index) => ({
    name,
    enabled: true,
    generate: async () => {
      attempts.push(name);

      if (index < 4) {
        throw new AIRouterError("Quota exhausted", 429);
      }

      return "Success";
    },
  }));

  const router = createAIRouter(providers);

  assert.equal(await router(request), "Success");
  assert.deepEqual(attempts, names);
});

test("All five exhausted providers return 503", async () => {
  const providers = names.map(name => ({
    name,
    enabled: true,
    generate: async () => {
      throw new AIRouterError("Quota exhausted", 429);
    },
  }));

  const router = createAIRouter(providers);

  await assert.rejects(
    () => router(request),
    {
      status: 503,
      message: "AI services are temporarily unavailable. Please try again in a few hours.",
    }
  );
});
