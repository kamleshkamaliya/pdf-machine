
import "server-only";

const OLLAMA_URL =
  process.env.OLLAMA_URL ||
  "http://ollama:11434";

const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL ||
  "qwen2.5:1.5b";

const REQUEST_TIMEOUT = 120000;
const MAX_CONTEXT = 2048;
const MAX_OUTPUT_TOKENS = 512;
const MAX_INPUT_BYTES = 4500;

// Share the concurrency limit between API routes
const stateKey = Symbol.for(
  "pdfmachine.ollama.state"
);

const state = globalThis[stateKey] || {
  activeRequests: 0,
};

globalThis[stateKey] = state;

// Provide safe errors for API responses
export class LocalAIError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = "LocalAIError";
    this.status = status;
  }
}

// Generate a response using the local AI model
export async function generateAI({
  system,
  prompt,
  json = false,
  maxTokens = 256,
}) {
  // Validate input messages
  if (
    typeof system !== "string" ||
    typeof prompt !== "string" ||
    !prompt.trim()
  ) {
    throw new LocalAIError(
      "Invalid AI request.",
      400
    );
  }

  // Restrict prompt size for the small context window
  const inputBytes = Buffer.byteLength(
    system + prompt,
    "utf8"
  );

  if (inputBytes > MAX_INPUT_BYTES) {
    throw new LocalAIError(
      "The selected text is too long for local AI processing.",
      413
    );
  }

  // Allow only one simultaneous AI request per process
  if (state.activeRequests >= 1) {
    throw new LocalAIError(
      "AI is currently busy. Please try again shortly.",
      429
    );
  }

  state.activeRequests += 1;

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT);

  try {
    const outputTokens = Math.min(
      MAX_OUTPUT_TOKENS,
      Math.max(
        32,
        Number.isFinite(maxTokens)
          ? Math.floor(maxTokens)
          : 256
      )
    );

    // Configure lightweight local inference
    const body = {
      model: OLLAMA_MODEL,

      messages: [
        {
          role: "system",
          content: system,
        },
        {
          role: "user",
          content: prompt,
        },
      ],

      stream: false,

      keep_alive: "5m",

      options: {
        temperature: 0.1,
        top_p: 0.9,
        num_ctx: MAX_CONTEXT,
        num_predict: outputTokens,
        num_thread: 1,
      },
    };

    // Request structured output when required
    if (json) {
      body.format = "json";
    }

    const response = await fetch(
      `${OLLAMA_URL.replace(/\/+$/, "")}/api/chat`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(body),

        signal: controller.signal,

        cache: "no-store",
      }
    );

    if (!response.ok) {
      console.error(
        "[Local AI] HTTP error:",
        response.status
      );

      throw new LocalAIError(
        "The local AI service is unavailable."
      );
    }

    const data = await response.json();

    const answer =
      data?.message?.content?.trim();

    if (!answer) {
      throw new LocalAIError(
        "AI returned an empty response."
      );
    }

    // Reject incomplete structured responses
    if (json && data.done_reason === "length") {
      throw new LocalAIError(
        "AI could not complete the analysis. Please try a shorter document.",
        422
      );
    }

    // Log performance without logging document contents
    console.info(
      "[Local AI] Request completed.",
      {
        model: OLLAMA_MODEL,
        durationMs: Math.round(
          (data.total_duration || 0) / 1000000
        ),
        generatedTokens: data.eval_count || 0,
      }
    );

    return answer;

  } catch (error) {
    if (error instanceof LocalAIError) {
      throw error;
    }

    if (controller.signal.aborted) {
      throw new LocalAIError(
        "AI processing timed out. Please try a shorter question.",
        504
      );
    }

    console.error(
      "[Local AI] Connection failed:",
      error.name
    );

    throw new LocalAIError(
      "Unable to connect to the local AI engine."
    );

  } finally {
    // Release resources after every request
    clearTimeout(timeout);

    state.activeRequests -= 1;
  }
}
