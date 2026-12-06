
import "server-only";
import { prisma } from "./prisma.js";

const MODEL =
  "@cf/meta/llama-3.1-8b-instruct-fast";

const REQUEST_TIMEOUT = 45000;
const MAX_INPUT_BYTES = 16000;
const MAX_OUTPUT_TOKENS = 600;

const DAILY_LIMIT_MESSAGE =
  "Our free AI usage limit has been reached for today. Please try again after 5:30 AM IST. All other PDF tools are still available.";

export class CloudflareAIError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = "CloudflareAIError";
    this.status = status;
  }
}

// Match the provider's daily UTC reset
function getUsageDay() {
  return new Date()
    .toISOString()
    .slice(0, 10);
}

// Enforce a maximum of 100 daily requests
function getDailyLimit() {
  const configured = Number(
    process.env.AI_DAILY_REQUEST_LIMIT || 100
  );

  if (
    !Number.isInteger(configured) ||
    configured < 1
  ) {
    return 100;
  }

  return Math.min(configured, 100);
}

// Reserve one request atomically in PostgreSQL
async function reserveRequest(day) {
  const limit = getDailyLimit();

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
    throw new CloudflareAIError(
      DAILY_LIMIT_MESSAGE,
      429
    );
  }
}

// Block requests after provider quota exhaustion
async function blockDailyUsage(day) {
  await prisma.aiDailyUsage.upsert({
    where: { day },
    create: {
      day,
      count: 0,
      blocked: true,
    },
    update: {
      blocked: true,
    },
  });
}

// Generate AI responses through the shared service
export async function generateAI({
  system,
  prompt,
  json = false,
  maxTokens = 300,
}) {
  const accountId =
    process.env.CLOUDFLARE_ACCOUNT_ID;

  const apiToken =
    process.env.CLOUDFLARE_API_TOKEN;

  // Validate server configuration
  if (!accountId || !apiToken) {
    throw new CloudflareAIError(
      "AI service is not configured."
    );
  }

  // Validate incoming text
  if (
    typeof system !== "string" ||
    typeof prompt !== "string" ||
    !prompt.trim()
  ) {
    throw new CloudflareAIError(
      "Invalid AI request.",
      400
    );
  }

  const inputBytes = Buffer.byteLength(
    system + prompt,
    "utf8"
  );

  if (inputBytes > MAX_INPUT_BYTES) {
    throw new CloudflareAIError(
      "Document text is too long.",
      413
    );
  }

  const outputTokens = Math.min(
    MAX_OUTPUT_TOKENS,
    Math.max(
      32,
      Number.isFinite(maxTokens)
        ? Math.floor(maxTokens)
        : 300
    )
  );

  const day = getUsageDay();

  try {
    // Count attempts before calling the provider
    await reserveRequest(day);

    const body = {
      messages: [
        {
          role: "system",
          content: json
            ? `${system}\nReturn valid JSON only.`
            : system,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: outputTokens,
      temperature: 0.1,
      stream: false,
    };

    const url =
      "https://api.cloudflare.com/client/v4/accounts/" +
      encodeURIComponent(accountId) +
      "/ai/run/" +
      MODEL;

    const response = await fetch(url, {
      method: "POST",

      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },

      body: JSON.stringify(body),

      signal: AbortSignal.timeout(
        REQUEST_TIMEOUT
      ),

      cache: "no-store",
    });

    const data = await response
      .json()
      .catch(() => null);

    const errorCodes = Array.isArray(
      data?.errors
    )
      ? data.errors.map(
          error => Number(error.code)
        )
      : [];

    // Handle the provider's daily free quota
    if (errorCodes.includes(3036)) {
      await blockDailyUsage(day);

      throw new CloudflareAIError(
        DAILY_LIMIT_MESSAGE,
        429
      );
    }

    // Handle temporary provider rate limits
    if (response.status === 429) {
      throw new CloudflareAIError(
        "AI is temporarily busy. Please try again shortly.",
        429
      );
    }

    if (
      !response.ok ||
      !data ||
      data.success === false
    ) {
      console.error(
        "[Cloudflare AI] Request failed:",
        response.status,
        errorCodes
      );

      throw new CloudflareAIError(
        "AI service is temporarily unavailable."
      );
    }

    const result = data.result?.response;

    let answer;

    if (typeof result === "string") {
      answer = result.trim();
    } else if (
      json &&
      result &&
      typeof result === "object"
    ) {
      answer = JSON.stringify(result);
    }

    if (!answer) {
      throw new CloudflareAIError(
        "AI returned an empty response.",
        502
      );
    }

    // Remove optional Markdown JSON fences
    if (json) {
      answer = answer
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
    }

    return answer;

  } catch (error) {
    if (error instanceof CloudflareAIError) {
      throw error;
    }

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new CloudflareAIError(
        "AI processing timed out. Please try again.",
        504
      );
    }

    // Avoid logging credentials or document text
    console.error(
      "[Cloudflare AI] Service error:",
      error.name
    );

    throw new CloudflareAIError(
      "AI service is temporarily unavailable."
    );
  }
}
