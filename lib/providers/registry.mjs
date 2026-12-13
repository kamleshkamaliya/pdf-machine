import { createChatProvider } from "./chat-compatible.mjs";
import { createMistralProvider } from "./mistral.mjs";

export function createProviderRegistry() {
  return [
    createChatProvider({
      name: "google",
      model: "gemini-2.5-flash-lite",
      enabled: false,
    }),

    createChatProvider({
      name: "nvidia",
      model: "google/gemma-3-12b-it",
      enabled: false,
    }),

    createChatProvider({
      name: "openrouter",
      model: "google/gemma-4-26b-a4b-it:free",
      enabled: false,
    }),

    createMistralProvider({
      model: "mistral-small-latest",
      enabled: false,
    }),

    createChatProvider({
      name: "grok",
      enabled: false,
    }),
  ];
}
