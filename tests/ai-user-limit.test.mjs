import test from "node:test";
import assert from "node:assert/strict";
import { createAIUserLimiter } from "../lib/ai-user-limit.mjs";

const secret = "test-secret".repeat(4);

function setup() {
  const counters = new Map();

  const prisma = {
    async $transaction(run) {
      const pending = new Map(counters);

      const result = await run({
        async $queryRaw(strings, key, limit) {
          const count = pending.get(key) || 0;
          if (count >= limit) return [];

          pending.set(key, count + 1);
          return [{ count: count + 1 }];
        }
      });

      for (const [key, value] of pending) {
        counters.set(key, value);
      }

      return result;
    }
  };

  return {
    counters,
    limit: createAIUserLimiter(prisma, secret)
  };
}

function request(ip = "192.0.2.1") {
  return {
    headers: new Headers({ "x-real-ip": ip })
  };
}

const work = async () => "Success";

test("Valid user request succeeds", async () => {
  const { limit } = setup();
  assert.equal(await limit(request(), "chat", work), "Success");
});

test("Third request in a minute is rejected", async () => {
  const { limit } = setup();

  await limit(request(), "chat", work);
  await limit(request(), "resume", work);

  await assert.rejects(
    () => limit(request(), "chat", work),
    { status: 429 }
  );
});

test("Different IP addresses have independent limits", async () => {
  const { limit } = setup();

  await limit(request(), "chat", work);
  await limit(request(), "chat", work);

  assert.equal(
    await limit(request("192.0.2.2"), "chat", work),
    "Success"
  );
});

test("Invalid client IP is rejected", async () => {
  const { limit } = setup();

  await assert.rejects(
    () => limit(request("invalid"), "chat", work),
    { status: 503 }
  );
});

test("Daily chat limit is enforced", async () => {
  const { limit, counters } = setup();

  for (let i = 0; i < 10; i++) {
    for (const key of counters.keys()) {
      if (key.startsWith("client:minute:")) {
        counters.delete(key);
      }
    }

    await limit(request(), "chat", work);
  }

  await assert.rejects(
    () => limit(request(), "chat", work),
    { status: 429 }
  );
});
