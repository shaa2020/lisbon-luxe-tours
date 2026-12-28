import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";
import { apiError, apiOk, preflight, withApi } from "@/lib/api/core.server";
import { normalizePhone, upsertCustomer } from "@/lib/api/data.server";
import { inboxKeys, saveMessage } from "@/lib/inbox/store.server";
import { whatsAppText } from "@/lib/inbox/whatsapp.server";

/**
 * Meta WhatsApp Cloud API webhook.
 * GET  = hub verification handshake
 * POST = incoming messages, verified with X-Hub-Signature-256
 * The keys come from Admin > Inbox > Connect (stored encrypted) or, if set, from
 * WHATSAPP_VERIFY_TOKEN / WHATSAPP_APP_SECRET. They never reach the browser.
 */

function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    const a = Buffer.from(header.slice(7), "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/v1/webhooks/whatsapp")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => preflight(request),

      // Meta verification handshake.
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const mode = url.searchParams.get("hub.mode");
        const token = url.searchParams.get("hub.verify_token");
        const challenge = url.searchParams.get("hub.challenge") ?? "";
        const expected = process.env["WHATSAPP_VERIFY_TOKEN"] || (await inboxKeys()).verifyToken;

        if (!expected) return new Response("Webhook not configured", { status: 503 });
        if (mode === "subscribe" && token === expected) {
          return new Response(challenge, {
            status: 200,
            headers: { "content-type": "text/plain" },
          });
        }
        return new Response("Forbidden", { status: 403 });
      },

      POST: withApi({ scope: null, limit: 600 }, async ({ request }) => {
        const secret = process.env["WHATSAPP_APP_SECRET"] || (await inboxKeys()).appSecret;
        const raw = await request.text();

        if (!secret) {
          console.error("[whatsapp] app secret is not configured");
          return apiError(request, "server_error", "Webhook not configured", 503);
        }
        if (!verifySignature(raw, request.headers.get("x-hub-signature-256"), secret)) {
          return apiError(request, "unauthorized", "Invalid signature", 401);
        }

        let payload: any;
        try {
          payload = JSON.parse(raw);
        } catch {
          return apiError(request, "validation_error", "Invalid JSON", 400);
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let stored = 0;
        let latest: { name: string; text: string } | null = null;

        for (const entry of payload?.entry ?? []) {
          for (const change of entry?.changes ?? []) {
            const value = change?.value ?? {};

            for (const msg of value.messages ?? []) {
              if (!msg?.from) continue;
              const phone = normalizePhone(String(msg.from));
              const contact = (value.contacts ?? []).find((c: any) => c?.wa_id === msg.from);
              const name: string | null = contact?.profile?.name ?? null;
              const text = whatsAppText(msg);
              const isNew = await saveMessage({
                channel: "whatsapp",
                address: phone,
                name,
                direction: "in",
                externalId: msg.id ?? null,
                text,
                type: msg.type ?? "text",
                at: new Date(Number(msg.timestamp) * 1000 || Date.now()).toISOString(),
                metadata: { wa: msg },
                customerId: async () =>
                  ((await upsertCustomer({ name, phone })).customer?.id as string) ?? null,
              });
              if (isNew) {
                stored += 1;
                latest = { name: name ?? phone, text };
              }
            }

            // Meta reports later when a reply could not be delivered.
            for (const st of value.statuses ?? []) {
              if (st?.status !== "failed" || !st.id) continue;
              const { data: row } = await supabaseAdmin
                .from("conversation_messages")
                .select("id, metadata")
                .eq("external_id", st.id)
                .maybeSingle();
              if (!row) continue;
              const reason = String(st.errors?.[0]?.title ?? "WhatsApp could not deliver it");
              await supabaseAdmin
                .from("conversation_messages")
                .update({ metadata: { ...(row.metadata as object), failed: reason.slice(0, 200) } })
                .eq("id", row.id);
            }
          }
        }

        if (latest) {
          const { sendAdminPush } = await import("@/lib/push.server");
          await sendAdminPush(
            supabaseAdmin,
            {
              title: `WhatsApp: ${latest.name}`,
              body: latest.text.slice(0, 140),
              url: "/admin/inbox",
              tag: `inbox-wa-${latest.name}`,
            },
            { permission: "messages.view" },
          );
        }

        // Meta sends again after an error; repeats are ignored by message id.
        return apiOk(request, { received: true, stored });
      }),
    },
  },
});
