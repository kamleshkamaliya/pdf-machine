import "server-only";

import { prisma } from "./prisma.js";
import { createProviderRegistry } from "./providers/registry.mjs";
import { createAIRouter, AIRouterError } from "./ai-router-core.mjs";
import { createBudgetManager } from "./ai-budget-manager.mjs";

export { AIRouterError };

const providers = createProviderRegistry();

const reserveAttempt = createBudgetManager(prisma, {
  globalLimit: 100,
  providerLimits: {
    google: 100,
    nvidia: 100,
    openrouter: 100,
    mistral: 100,
    grok: 100,
  },
});

export const generateAI = createAIRouter(providers, {
  providerTimeout: 8000,
  totalTimeout: 45000,
  reserveAttempt,
});
