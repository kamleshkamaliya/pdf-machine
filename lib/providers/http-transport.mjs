import { AIRouterError } from "../ai-router-core.mjs";

export function createHTTPTransport({
  endpoint,
  apiKey,
  fetchImpl = fetch,
}) {
  const url = new URL(endpoint);

  if (url.protocol !== "https:") {
    throw new Error("HTTPS endpoint required");
  }

  return async function transport(body, signal) {
    if (!apiKey) {
      throw new AIRouterError("API key missing", 401);
    }

    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal,
      cache: "no-store",
      redirect: "error",
    });

    if (!response.ok) {
      throw new AIRouterError(
        "Provider request failed",
        response.status
      );
    }

    return response.json();
  };
}
