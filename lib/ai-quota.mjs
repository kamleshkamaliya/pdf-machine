import { AIRouterError } from "./ai-router-core.mjs";

export function createAttemptBudget(prisma, limit = 100) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Invalid daily usage limit");
  }

  return async function reserveAttempt() {
    // Use a separate counter for the new router
    const day =
      "router:" + new Date().toISOString().slice(0, 10);

    // Reserve usage atomically in PostgreSQL
    const rows = await prisma.$queryRaw`
      INSERT INTO "AiDailyUsage"
        ("day", "count", "blocked")
      VALUES
        (${day}, 1, false)
      ON CONFLICT ("day")
      DO UPDATE SET
        "count" = "AiDailyUsage"."count" + 1
      WHERE
        "AiDailyUsage"."count" < ${limit}
        AND "AiDailyUsage"."blocked" = false
      RETURNING "count"
    `;

    if (rows.length === 0) {
      throw new AIRouterError(
        "Our AI servers are currently busy. Please try again in a few hours. All other PDF tools are working normally.",
        503
      );
    }

    return rows[0].count;
  };
}
