/**
 * Where the admin AI tools (blog writer, tour builder, research) send their
 * requests. Any OpenAI-compatible chat-completions API works.
 *
 * Default: Google Gemini's free tier. Create a key at
 * https://aistudio.google.com/apikey and set it as the AI_API_KEY secret.
 * Optional: AI_BASE_URL (another OpenAI-compatible API) and AI_MODEL.
 */
const GEMINI_OPENAI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const DEFAULT_MODEL = "gemini-2.5-flash";

export type AiEndpoint = { url: string; headers: Record<string, string>; model: string };

export function aiEndpoint(): AiEndpoint | null {
  const key = process.env["AI_API_KEY"];
  if (key) {
    return {
      url: process.env["AI_BASE_URL"] || GEMINI_OPENAI_URL,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      model: process.env["AI_MODEL"] || DEFAULT_MODEL,
    };
  }
  // Still running on Lovable: keep using its built-in AI gateway.
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (lovableKey) {
    return {
      url: "https://ai.gateway.lovable.dev/v1/chat/completions",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": lovableKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      model: "google/gemini-3-flash-preview",
    };
  }
  return null;
}

export function aiNotConfiguredError() {
  return new Error(
    "AI is not set up yet. Add a free Google Gemini key as the AI_API_KEY secret (see docs/aws-amplify.md).",
  );
}

export function aiHttpError(status: number, body: string) {
  if (status === 429)
    return new Error("AI is busy or the free daily limit is reached. Try again later.");
  if (status === 402) return new Error("AI credits are exhausted.");
  if (status === 401 || status === 403)
    return new Error("The AI key was refused. Check the AI_API_KEY secret.");
  return new Error(`AI request failed (${status}). ${body.slice(0, 300)}`);
}
