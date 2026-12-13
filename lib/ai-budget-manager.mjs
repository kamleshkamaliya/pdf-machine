import { createAttemptBudget } from "./ai-quota.mjs";
import { createProviderBudget } from "./ai-provider-quota.mjs";

export function createBudgetManager(
  prisma,
  { globalLimit, providerLimits }
) {
  return async function reserveAttempt(providerName) {
    // Reserve both budgets in one atomic transaction
    return prisma.$transaction(async (tx) => {
      const reserveProvider =
        createProviderBudget(tx, providerLimits);

      const reserveGlobal =
        createAttemptBudget(tx, globalLimit);

      const providerCount =
        await reserveProvider(providerName);

      const globalCount =
        await reserveGlobal();

      return {
        providerCount,
        globalCount,
      };
    }, {
      maxWait: 1000,
      timeout: 3000,
    });
  };
}
