/**
 * Runs the inbox assistant's language model on Cloudflare Workers AI (free daily allowance).
 * Only our website may use it: each request carries a short-lived token signed with the
 * website's push key. PUBLIC_KEYS holds the matching public key, so no secret is stored here.
 */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const bytes = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

async function allowed(token, body, keys) {
  const [payload, signature] = (token ?? "").split(".");
  if (!payload || !signature) return false;
  for (const k of keys.split(",")) {
    const key = await crypto.subtle.importKey(
      "raw",
      bytes(k),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      bytes(signature),
      new TextEncoder().encode(payload),
    );
    if (!ok) continue;
    const p = JSON.parse(new TextDecoder().decode(bytes(payload)));
    const hash = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)));
    return p.aud === "tuktuk24-ai" && p.exp > Date.now() && p.hash === hash;
  }
  return false;
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("Not found", { status: 404 });
    const body = await request.text();
    if (body.length > 60_000) return new Response("Too large", { status: 413 });
    const ok = await allowed(request.headers.get("x-token"), body, env.PUBLIC_KEYS).catch(
      () => false,
    );
    if (!ok) return new Response("Unauthorized", { status: 401 });
    try {
      const r = await env.AI.run(MODEL, {
        messages: JSON.parse(body).messages,
        max_tokens: 900,
        temperature: 0.4,
        chat_template_kwargs: { enable_thinking: false },
      });
      return Response.json({ text: r.choices?.[0]?.message?.content ?? r.response ?? "" });
    } catch (e) {
      return Response.json({ error: String(e?.message ?? e).slice(0, 300) }, { status: 502 });
    }
  },
};
