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

const provider = (name, generate) => ({
  name,
  enabled: true,
  generate,
});

test("Primary provider succeeds", async () => {
  const router = createAIRouter([
    provider("Primary", async () => "Success"),
  ]);

  assert.equal(await router(request), "Success");
});

test("Quota exhaustion triggers fallback", async () => {
  const router = createAIRouter([
    provider("Primary", async () => {
      throw new AIRouterError("Quota exceeded", 429);
    }),
    provider("Fallback", async () => "Success"),
  ]);

  assert.equal(await router(request), "Success");
});

test("Provider cooldown prevents repeated calls", async () => {
  let calls = 0;

  const router = createAIRouter([
    provider("Primary", async () => {
      calls++;
      throw new AIRouterError("Rate limit", 429);
    }),
    provider("Fallback", async () => "Success"),
  ]);

  await router(request);
  await router(request);

  assert.equal(calls, 1);
});

test("Timeout triggers fallback", async () => {
  const router = createAIRouter([
    provider("Slow", async () => new Promise(() => {})),
    provider("Fallback", async () => "Success"),
  ], {
    providerTimeout: 20,
  });

  assert.equal(await router(request), "Success");
});

test("Invalid JSON triggers fallback", async () => {
  const router = createAIRouter([
    provider("Primary", async () => "Invalid JSON"),
    provider("Fallback", async () => '{"score":85}'),
  ]);

  assert.equal(
    await router({ ...request, json: true }),
    '{"score":85}'
  );
});

test("Invalid response structure triggers fallback", async () => {
  const router = createAIRouter([
    provider("Primary", async () => '{"score":200}'),
    provider("Fallback", async () => '{"score":85}'),
  ]);

  const result = await router({
    ...request,
    json: true,
    validate: (data) => {
      if (data.score < 0 || data.score > 100) {
        throw new Error("Invalid score");
      }
    },
  });

  assert.equal(result, '{"score":85}');
});

test("All providers unavailable returns 503", async () => {
  const router = createAIRouter([]);

  await assert.rejects(
    () => router(request),
    { status: 503 }
  );
});

test("Permission restrictions stop fallback", async () => {
  const router = createAIRouter([
    provider("Primary", async () => {
      throw new AIRouterError("Forbidden", 403);
    }),
    provider("Fallback", async () => "Success"),
  ]);

  await assert.rejects(
    () => router(request),
    { status: 403 }
  );
});
