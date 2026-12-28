/** Saves inbox messages in `conversations` / `conversation_messages`. Server only. */
import { loadAllGatewaySecrets } from "@/lib/gateway-secrets.server";
import type { WhatsAppKeys } from "./whatsapp.server";

const DUPLICATE = "23505";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function inboxKeys() {
  const all = await loadAllGatewaySecrets();
  const gmail = all["inbox_gmail:live"];
  const wa = all["inbox_whatsapp:live"];
  return {
    gmail:
      gmail?.address && gmail.password
        ? (gmail as { address: string; password: string; signature?: string })
        : null,
    whatsapp: wa?.token && wa.phone_number_id ? (wa as WhatsAppKeys & { label?: string }) : null,
    /** Exists before WhatsApp is connected: Meta checks it first. */
    verifyToken: wa?.verify_token ?? null,
    appSecret: wa?.app_secret ?? null,
  };
}

export type Incoming = {
  channel: "email" | "whatsapp";
  /** Email address, or phone number with +. Stored in `conversations.phone`. */
  address: string;
  name?: string | null;
  direction: "in" | "out";
  externalId: string | null;
  text: string;
  type?: string;
  at: string;
  /** Already read in Gmail: do not mark it as new. */
  seen?: boolean;
  metadata?: Record<string, unknown>;
  /** The team starts this conversation. */
  start?: boolean;
  customerId?: () => Promise<string | null>;
};

/** Stores one message once. Returns true when it was new. */
export async function saveMessage(m: Incoming): Promise<boolean> {
  const sb = await db();
  const find = () =>
    sb
      .from("conversations")
      .select("id, last_message_at, display_name, source")
      .eq("phone", m.address)
      .eq("channel", m.channel)
      .maybeSingle();

  let { data: chat, error } = await find();
  if (error) throw new Error(error.message);
  if (!chat) {
    // Emails the team wrote to strangers are not guest conversations.
    if (m.direction === "out" && !m.start) return false;
    const created = await sb
      .from("conversations")
      .insert({
        phone: m.address,
        display_name: m.name ?? null,
        channel: m.channel,
        handled_by: "human",
        source: m.channel === "email" ? "gmail" : "whatsapp_cloud_api",
        status: "open",
        customer_id: (await m.customerId?.()) ?? null,
      })
      .select("id, last_message_at, display_name, source")
      .single();
    // Someone else opened the inbox at the same moment.
    if (created.error?.code === DUPLICATE) ({ data: chat, error } = await find());
    else ({ data: chat, error } = created);
    if (error || !chat) throw new Error(error?.message ?? "Could not save the conversation.");
  }

  const saved = await sb.from("conversation_messages").insert({
    conversation_id: chat.id,
    sender: m.direction === "in" ? "customer" : "agent",
    body: m.text || null,
    message_type: m.type ?? "text",
    external_id: m.externalId,
    sent_at: m.at,
    metadata: (m.metadata ?? {}) as never,
  });
  if (saved.error?.code === DUPLICATE) return false;
  if (saved.error) throw new Error(saved.error.message);

  if (!chat.last_message_at || Date.parse(m.at) >= Date.parse(chat.last_message_at)) {
    await sb
      .from("conversations")
      .update({
        last_message_at: m.at,
        status:
          chat.source === "gmail:hidden"
            ? "done"
            : m.direction === "in" && !m.seen
              ? "new"
              : "open",
        ...(m.direction === "in" && m.name && !chat.display_name ? { display_name: m.name } : {}),
      })
      .eq("id", chat.id);
  }
  return true;
}

/** Alerts the team once per check, whoever triggered it. Old or already read emails stay quiet. */
async function alertNewMail(
  mails: { address: string; name: string | null; subject: string | null; text: string }[],
) {
  if (!mails.length) return;
  const sb = await db();
  const { data: hidden } = await sb
    .from("conversations")
    .select("phone")
    .eq("source", "gmail:hidden")
    .in("phone", [...new Set(mails.map((m) => m.address))]);
  const items = mails.filter((m) => !hidden?.some((h) => h.phone === m.address));
  if (!items.length) return;
  const { sendAdminPush } = await import("@/lib/push.server");
  const last = items[items.length - 1]!;
  const who = (m: { name: string | null; address: string }) => m.name || m.address;
  const { data: chat } = await sb
    .from("conversations")
    .select("id")
    .eq("phone", last.address)
    .eq("channel", "email")
    .maybeSingle();
  await sendAdminPush(
    sb,
    items.length === 1
      ? {
          title: `Email: ${who(last)}`,
          body: (last.subject || last.text).replace(/\s+/g, " ").slice(0, 140),
          url: chat ? `/admin/inbox?chat=${chat.id}` : "/admin/inbox",
          tag: `inbox-${last.address}`,
        }
      : {
          title: `${items.length} new emails`,
          body: [...new Set(items.map(who))].join(", ").slice(0, 140),
          url: "/admin/inbox",
          tag: "inbox-email",
        },
    { permission: "messages.view" },
  );
}

let lastSync = 0;
let running: Promise<number> | null = null;

/** Brings in new Gmail messages, at most once every 45 seconds unless forced. */
export async function syncGmail(force = false): Promise<number> {
  if (running) return running;
  if (!force && Date.now() - lastSync < 45_000) return 0;
  running = (async () => {
    const { gmail } = await inboxKeys();
    if (!gmail) return 0;
    const { fetchGmail } = await import("./gmail.server");
    const sb = await db();
    const stored = async (
      ids: string[],
      read: (part: string[]) => PromiseLike<{ data: any[] | null; error: any }>,
      column: string,
    ) => {
      const have = new Set<string>();
      for (let i = 0; i < ids.length; i += 50) {
        const { data, error } = await read(ids.slice(i, i + 50));
        if (error) throw new Error(error.message);
        for (const r of data ?? []) have.add(r[column]);
      }
      return have;
    };
    const items = await fetchGmail(
      gmail.address,
      gmail.password,
      (ids) =>
        stored(
          ids,
          (part) => sb.from("conversation_messages").select("external_id").in("external_id", part),
          "external_id",
        ),
      (addresses) =>
        stored(
          addresses,
          (part) =>
            sb.from("conversations").select("phone").eq("channel", "email").in("phone", part),
          "phone",
        ),
    );
    items.sort((a, b) => a.at.localeCompare(b.at));
    let added = 0;
    const fresh: typeof items = [];
    for (const m of items) {
      const isNew = await saveMessage({
        channel: "email",
        address: m.address,
        name: m.name,
        direction: m.direction,
        externalId: m.externalId,
        text: m.text,
        at: m.at,
        seen: m.seen,
        metadata: {
          subject: m.subject,
          message_id: m.messageId,
          references: m.references,
          attachments: m.attachments,
          cc: m.cc,
          partial: m.partial,
        },
      });
      if (isNew && m.direction === "in") {
        added++;
        if (!m.seen && Date.now() - Date.parse(m.at) < 6 * 3_600_000) fresh.push(m);
      }
    }
    lastSync = Date.now();
    await alertNewMail(fresh);
    const { ensureWatch } = await import("./watch.server");
    await ensureWatch(gmail).catch((e) => console.error("[inbox] background check is off", e));
    return added;
  })().finally(() => {
    running = null;
  });
  return running;
}
