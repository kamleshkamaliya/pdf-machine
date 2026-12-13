import { AIRouterError } from "../ai-router-core.mjs";

export function createChatProvider({
  name,
  model,
  transport,
  enabled = false,
}) {
  return {
    name,
    enabled: Boolean(enabled && transport),

    async generate(request) {
      if (!enabled || !transport) {
        throw new AIRouterError("Provider disabled", 403);
      }

      const data = await transport({
        model,
        messages: [
          {
            role: "system",
            content: request.json
              ? request.system + "\nReturn valid JSON only."
              : request.system,
          },
          {
            role: "user",
            content: request.prompt,
          },
        ],
        max_tokens: request.maxTokens,
        temperature: 0.1,
        stream: false,
      }, request.signal);

      const choice = data?.choices?.[0];

      // Preserve provider safety restrictions
      if (
        choice?.finish_reason === "content_filter" ||
        choice?.message?.refusal
      ) {
        throw new AIRouterError("Request blocked", 403);
      }

      const answer = choice?.message?.content;

      if (typeof answer !== "string" || !answer.trim()) {
        throw new AIRouterError("Empty AI response", 502);
      }

      return answer.trim();
    },
  };
}
