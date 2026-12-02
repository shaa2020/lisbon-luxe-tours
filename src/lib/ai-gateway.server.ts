// Shared AI chat-completions call via Vercel AI Gateway (OpenAI-compatible).
// Replaces the Lovable AI gateway. Configure on Vercel:
//   AI_GATEWAY_API_KEY  – optional on Vercel (the deployment's OIDC token is used);
//                         needed elsewhere. Vercel dashboard → AI Gateway → API keys
//   AI_MODEL (optional) – "provider/model", defaults to DEFAULT_AI_MODEL
// AI_GATEWAY_URL can point at any other OpenAI-compatible endpoint.

export const DEFAULT_AI_MODEL = "google/gemini-3-flash";

export function aiConfigured(): boolean {
  return Boolean(
    process.env["AI_GATEWAY_API_KEY"] || process.env["VERCEL_OIDC_TOKEN"] || process.env["VERCEL"],
  );
}

/** API key if set, otherwise the deployment's Vercel OIDC token (works on Vercel with no key). */
async function gatewayToken(): Promise<string | undefined> {
  if (process.env["AI_GATEWAY_API_KEY"]) return process.env["AI_GATEWAY_API_KEY"];
  try {
    const { getVercelOidcToken } = await import("@vercel/oidc");
    return await getVercelOidcToken();
  } catch {
    return process.env["VERCEL_OIDC_TOKEN"];
  }
}

/** POST a chat-completions body (model filled in) and return the raw message content. */
export async function aiChatCompletion(body: Record<string, unknown>): Promise<string | undefined> {
  const key = await gatewayToken();
  if (!key) throw new Error("AI is not configured (missing AI_GATEWAY_API_KEY).");

  const base = (process.env["AI_GATEWAY_URL"] || "https://ai-gateway.vercel.sh/v1").replace(
    /\/+$/,
    "",
  );
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: process.env["AI_MODEL"] || DEFAULT_AI_MODEL, ...body }),
  });

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 429) throw new Error("AI is busy right now. Please try again in a moment.");
    if (res.status === 402)
      throw new Error("AI credits are exhausted. Add credits to your AI Gateway account.");
    throw new Error(`AI request failed (${res.status}). ${text.slice(0, 300)}`);
  }

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content;
}
