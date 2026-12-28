/** Saves inbox messages in `conversations` / `conversation_messages`. Server only. */
import { loadAllGatewaySecrets, saveGatewaySecrets } from "@/lib/gateway-secrets.server";
import type { HistoryState, MailItem } from "./gmail.server";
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
  /** Newsletter, notice or login code: only the owner may see the conversation. */
  auto?: boolean;
  /** From before the inbox existed: it needs no answer now. */
  old?: boolean;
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
        source: m.channel === "whatsapp" ? "whatsapp_cloud_api" : m.auto ? "gmail:auto" : "gmail",
        status: m.old ? "done" : "open",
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

  // The first real email from an address that had only sent notices: the team sees it from now on.
  if (chat.source === "gmail:auto" && !m.auto && m.direction === "in")
    await sb.from("conversations").update({ source: "gmail" }).eq("id", chat.id);

  if (!chat.last_message_at || Date.parse(m.at) >= Date.parse(chat.last_message_at)) {
    await sb
      .from("conversations")
      .update({
        last_message_at: m.at,
        ...(m.old
          ? {}
          : {
              status:
                chat.source === "gmail:hidden"
                  ? "done"
                  : m.direction === "in" && !m.seen
                    ? "new"
                    : "open",
            }),
        ...(m.direction === "in" && m.name && !chat.display_name ? { display_name: m.name } : {}),
      })
      .eq("id", chat.id);
  }
  return true;
}

const emailMessage = (m: MailItem): Incoming => ({
  channel: "email",
  address: m.address,
  name: m.name,
  direction: m.direction,
  externalId: m.externalId,
  text: m.text,
  at: m.at,
  seen: m.seen,
  auto: m.auto,
  start: true,
  metadata: {
    subject: m.subject,
    message_id: m.messageId,
    references: m.references,
    attachments: m.attachments,
    cc: m.cc,
    partial: m.partial,
    ...(m.auto ? { auto: true } : {}),
  },
});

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
    const items = await fetchGmail(gmail.address, gmail.password, async (ids) => {
      const have = new Set<string>();
      for (let i = 0; i < ids.length; i += 50) {
        const { data, error } = await sb
          .from("conversation_messages")
          .select("external_id")
          .in("external_id", ids.slice(i, i + 50));
        if (error) throw new Error(error.message);
        for (const r of data ?? []) if (r.external_id) have.add(r.external_id);
      }
      return have;
    });
    items.sort((a, b) => a.at.localeCompare(b.at));
    let added = 0;
    const fresh: typeof items = [];
    for (const m of items) {
      const isNew = await saveMessage(emailMessage(m));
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

/** Messages people left in the website's contact form before the inbox existed. */
async function importContactForm() {
  const sb = await db();
  const { data, error } = await sb
    .from("contact_messages")
    .select("id, name, email, subject, message, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  for (const c of data ?? [])
    await saveMessage({
      channel: "email",
      address: c.email.trim().toLowerCase(),
      name: c.name,
      direction: "in",
      externalId: `form:${c.id}`,
      text: c.message,
      at: new Date(c.created_at).toISOString(),
      seen: true,
      old: true,
      metadata: { subject: `Website form: ${c.subject || "Website enquiry"}` },
    });
}

let importing: Promise<HistoryState | null> | null = null;

/** Brings in older emails for about `ms`, then returns how far it got. Call again until `done`. */
export async function importHistory(ms = 12_000): Promise<HistoryState | null> {
  importing ??= (async () => {
    const all = await loadAllGatewaySecrets();
    const gmail = all["inbox_gmail:live"];
    if (!gmail?.address || !gmail.password) return null;
    const saved = all["inbox_history:live"]?.state;
    let state: HistoryState | null = saved ? JSON.parse(saved) : null;
    if (state?.address !== gmail.address) state = null;
    if (state?.done) return state;
    if (!state) await importContactForm();
    const { fetchHistory } = await import("./gmail.server");
    return fetchHistory(
      gmail.address,
      gmail.password,
      state ?? { address: gmail.address, box: 0, before: null, read: 0, total: 0, done: false },
      async (items, next) => {
        let failed = 0;
        for (const m of items)
          try {
            await saveMessage({ ...emailMessage(m), old: true });
          } catch (e) {
            // One strange email must not stop all the others.
            failed++;
            console.error("[inbox] older email not saved", e);
          }
        if (failed && failed === items.length) throw new Error("Older emails could not be saved.");
        await saveGatewaySecrets("inbox_history", "live", { state: JSON.stringify(next) });
      },
      Date.now() + ms,
    );
  })().finally(() => {
    importing = null;
  });
  return importing;
}
