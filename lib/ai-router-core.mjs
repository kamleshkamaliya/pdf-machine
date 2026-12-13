export class AIRouterError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = "AIRouterError";
    this.status = status;
  }
}

const UNAVAILABLE_MESSAGE =
  "Our AI servers are currently busy. Please try again in a few hours. All other PDF tools are working normally.";

async function withTimeout(provider, request, timeout) {
  const controller = new AbortController();
  let timer;

  try {
    return await Promise.race([
      Promise.resolve().then(() =>
        provider.generate({
          ...request,
          signal: controller.signal,
        })
      ),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new AIRouterError("Provider timeout", 504));
        }, timeout);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function createAIRouter(
  providers,
  {
    providerTimeout = 12000,
    totalTimeout = 45000,
    reserveAttempt = async () => {},
  } = {}
) {
  const cooldowns = new Map();

  return async function generateAI(request) {
    // Validate incoming requests
    if (
      typeof request?.system !== "string" ||
      typeof request?.prompt !== "string" ||
      !request.prompt.trim()
    ) {
      throw new AIRouterError("Invalid AI request.", 400);
    }

    if (
      Buffer.byteLength(
        request.system + request.prompt,
        "utf8"
      ) > 16000
    ) {
      throw new AIRouterError("Document text is too long.", 413);
    }

    const deadline = Date.now() + totalTimeout;

    const maxTokens = Math.min(
      600,
      Math.max(
        32,
        Number.isFinite(request.maxTokens)
          ? Math.floor(request.maxTokens)
          : 300
      )
    );

    for (const provider of providers) {
      if (!provider.enabled) continue;

      // Skip temporarily unavailable providers
      if ((cooldowns.get(provider.name) || 0) > Date.now()) {
        continue;
      }

      const remaining = deadline - Date.now();

      if (remaining <= 0) break;

      // Reserve usage before contacting the provider
      try {
        await reserveAttempt(provider.name);
      } catch (error) {
        // Skip providers with exhausted budgets
        if (error.code === "PROVIDER_BUDGET_EXHAUSTED") {
          continue;
        }

        throw new AIRouterError(UNAVAILABLE_MESSAGE, 503);
      }

      if (Date.now() >= deadline) {
        break;
      }

      try {
        let answer = await withTimeout(
          provider,
          { ...request, maxTokens },
          Math.min(providerTimeout, deadline - Date.now())
        );

        if (typeof answer !== "string" || !answer.trim()) {
          throw new AIRouterError("Empty response", 502);
        }

        answer = answer.trim();

        // Validate JSON responses
        if (request.json) {
          answer = answer
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "")
            .trim();

          try {
            const parsed = JSON.parse(answer);

            if (request.validate) {
              request.validate(parsed);
            }
          } catch {
            throw new AIRouterError("Invalid AI response", 502);
          }
        }

        console.info(`[AI Router] Success: ${provider.name}`);

        return answer;

      } catch (error) {
        // Preserve safety and permission restrictions
        if ([400, 401, 403, 413, 422].includes(error.status)) {
          throw new AIRouterError(
            "AI request could not be processed.",
            error.status
          );
        }

        // Apply provider cooldown
        const cooldown =
          [402, 429].includes(error.status)
            ? 3600000
            : 60000;

        cooldowns.set(
          provider.name,
          Date.now() + cooldown
        );

        console.warn(
          `[AI Router] Unavailable: ${provider.name}`
        );
      }
    }

    throw new AIRouterError(UNAVAILABLE_MESSAGE, 503);
  };
}
