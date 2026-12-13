import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { AIRouterError } from "./ai-router-core.mjs";

export function createAIUserLimiter(prisma, secret) {
  const active = new Set();

  const limits = {
    chat: 10,
    resume: 2,
  };

  return async function withAIUserLimit(req, tool, work) {
    const ip = req.headers.get("x-real-ip");

    if (!ip || !isIP(ip) || !secret || secret.length < 32) {
      throw new AIRouterError(
        "AI service is temporarily unavailable.",
        503
      );
    }

    if (!Object.hasOwn(limits, tool)) {
      throw new AIRouterError("Invalid AI tool.", 400);
    }

    const user = createHmac("sha256", secret)
      .update(ip)
      .digest("hex");

    if (active.has(user)) {
      throw new AIRouterError(
        "Please finish your current AI request first.",
        429
      );
    }

    active.add(user);

    try {
      const now = Date.now();

      // Reset daily limits at midnight IST
      const day = new Date(now + 19800000)
        .toISOString()
        .slice(0, 10);

      const minute = Math.floor(now / 60000);

      await prisma.$transaction(async (tx) => {
        async function reserve(key, limit, message) {
          const rows = await tx.$queryRaw`
            INSERT INTO "AiDailyUsage"
              ("day", "count", "blocked")
            VALUES (${key}, 1, false)
            ON CONFLICT ("day")
            DO UPDATE SET
              "count" = "AiDailyUsage"."count" + 1
            WHERE "AiDailyUsage"."count" < ${limit}
              AND "AiDailyUsage"."blocked" = false
            RETURNING "count"
          `;

          if (!rows.length) {
            throw new AIRouterError(message, 429);
          }
        }

        await reserve(
          `client:minute:${user}:${minute}`,
          2,
          "Too many requests. Please try again in a minute."
        );

        await reserve(
          `client:daily:${user}:${tool}:${day}`,
          limits[tool],
          "You have reached your daily AI usage limit. Please try again tomorrow."
        );
      }, {
        maxWait: 1000,
        timeout: 3000,
      });

      return await work();

    } finally {
      active.delete(user);
    }
  };
}
