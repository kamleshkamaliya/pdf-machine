import "server-only";

import { prisma } from "./prisma.js";

import {
  createAIRouter,
  AIRouterError,
} from "./ai-router-core.mjs";

import {
  createBudgetManager,
} from "./ai-budget-manager.mjs";

export { AIRouterError };

// Keep external providers disabled during development
const providers = [];

const reserveAttempt = createBudgetManager(prisma, {
  globalLimit: 100,
  providerLimits: {},
});

export const generateAI = createAIRouter(
  providers,
  {
    providerTimeout: 12000,
    totalTimeout: 45000,
    reserveAttempt,
  }
);
