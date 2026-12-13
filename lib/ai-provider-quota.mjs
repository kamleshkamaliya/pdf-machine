export class ProviderQuotaError extends Error {
  constructor() {
    super("Provider daily budget exhausted");
    this.name = "ProviderQuotaError";
    this.code = "PROVIDER_BUDGET_EXHAUSTED";
  }
}

export function createProviderBudget(prisma, limits) {
  return async function reserveProvider(name) {
    const limit = limits[name];

    if (!Number.isInteger(limit) || limit < 1) {
      throw new ProviderQuotaError();
    }

    // Maintain an independent daily counter
    const date = new Date().toISOString().slice(0, 10);
    const day = `provider:${name}:${date}`;

    // Reserve one attempt atomically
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
      throw new ProviderQuotaError();
    }

    return rows[0].count;
  };
}
