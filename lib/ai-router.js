import "server-only";
import { createMistralProvider } from "./providers/mistral.mjs";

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
const providers = [
  createMistralProvider({
    apiKey: process.env.MISTRAL_API_KEY,
    model: "mistral-small-latest",
    enabled: false,
  }),
];

const reserveAttempt = createBudgetManager(prisma, {
  globalLimit: 100,
  providerLimits: { mistral: 100 },
});

export const generateAI = createAIRouter(
  providers,
  {
    providerTimeout: 12000,
    totalTimeout: 45000,
    reserveAttempt,
  }
);
