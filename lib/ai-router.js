import "server-only";

import { prisma } from "./prisma.js";
import { createProviderRegistry } from "./providers/registry.mjs";
import { createAIRouter, AIRouterError } from "./ai-router-core.mjs";
import { createBudgetManager } from "./ai-budget-manager.mjs";

export { AIRouterError };

const providers = createProviderRegistry();

const providerLimits = {
  google: 100,
  nvidia: 100,
  openrouter: 100,
  mistral: 100,
};

const globalLimit = Object.values(providerLimits)
  .reduce((total, limit) => total + limit, 0);

const reserveAttempt = createBudgetManager(prisma, {
  globalLimit,
  providerLimits,
});

export const generateAI = createAIRouter(providers, {
  providerTimeout: 8000,
  totalTimeout: 45000,
  reserveAttempt,
});

import { createAIUserLimiter } from "./ai-user-limit.mjs";

export const withAIUserLimit = createAIUserLimiter(
  prisma,
  process.env.AI_RATE_LIMIT_SECRET
);
