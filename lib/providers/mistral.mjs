import { AIRouterError } from "../ai-router-core.mjs";

export function createMistralProvider({
  apiKey,
  model = "mistral-small-latest",
  enabled = false,
}) {
  return {
    name: "mistral",
    enabled: Boolean(enabled && apiKey),

    async generate({
      system,
      prompt,
      json,
      maxTokens,
      signal,
    }) {
      if (!enabled || !apiKey) {
        throw new AIRouterError("Provider disabled", 403);
      }

      const response = await fetch(
        "https://api.mistral.ai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
            temperature: 0.1,
            max_tokens: maxTokens,
            stream: false,
            ...(json && {
              response_format: {
                type: "json_object",
              },
            }),
          }),
          signal,
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new AIRouterError(
          "Mistral API request failed",
          response.status
        );
      }

      const data = await response.json();
      const choice = data.choices?.[0];

      if (
        choice?.finish_reason === "content_filter" ||
        choice?.message?.refusal
      ) {
        throw new AIRouterError(
          "Request cannot be processed",
          403
        );
      }

      const answer = choice?.message?.content;

      if (
        typeof answer !== "string" ||
        !answer.trim()
      ) {
        throw new AIRouterError("Empty AI response", 502);
      }

      return answer.trim();
    },
  };
}
