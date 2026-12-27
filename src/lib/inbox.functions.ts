import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPermission } from "./roles";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const idSchema = z.object({ id: z.string().uuid() });

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export type InboxChat = {
  id: string;
  channel: "email" | "whatsapp";
  address: string;
  name: string;
  status: "new" | "open" | "done";
  at: string | null;
  preview: string;
  lastFromUs: boolean;
};

export type InboxMessage = {
  id: string;
  fromGuest: boolean;
  text: string;
  subject: string | null;
  at: string;
  by: string | null;
  attachments: string[];
  failed: string | null;
};

export const inboxConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "messages.view");
    const { inboxKeys } = await import("./inbox/store.server");
    const k = await inboxKeys();
    return { gmail: k.gmail?.address ?? null, whatsapp: k.whatsapp?.label ?? null };
  });

export const listInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InboxChat[]> => {
    await assertPermission(context, "messages.view");
    const sb = await admin();
    const { data, error } = await sb
      .from("conversations")
      .select(
        "id, channel, phone, display_name, status, last_message_at, conversation_messages(sender, body, metadata, sent_at)",
      )
      .in("channel", ["email", "whatsapp"])
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("sent_at", { referencedTable: "conversation_messages", ascending: false })
      .limit(1, { referencedTable: "conversation_messages" })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((c) => {
      const last = c.conversation_messages[0];
      const subject = (last?.metadata as { subject?: string } | null)?.subject;
      return {
        id: c.id,
        channel: c.channel as InboxChat["channel"],
        address: c.phone,
        name: c.display_name || c.phone,
        status: c.status === "new" || c.status === "done" ? c.status : "open",
        at: c.last_message_at,
        preview: (last?.body || subject || "").replace(/\s+/g, " ").slice(0, 140),
        lastFromUs: Boolean(last && last.sender !== "customer"),
      };
    });
  });

export const readInboxChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const sb = await admin();
    const { data: rows, error } = await sb
      .from("conversation_messages")
      .select("id, sender, body, sent_at, metadata")
      .eq("conversation_id", data.id)
      .order("sent_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const messages = (rows ?? []).reverse().map((m): InboxMessage => {
      const meta = (m.metadata ?? {}) as Record<string, any>;
      return {
        id: m.id,
        fromGuest: m.sender === "customer",
        text: m.body ?? "",
        subject: meta["subject"] ?? null,
        at: m.sent_at,
        by: meta["by"] ?? null,
        attachments: meta["attachments"] ?? [],
        failed: meta["failed"] ?? null,
      };
    });
    const lastGuest = messages.filter((m) => m.fromGuest).at(-1);
    return {
      messages,
      /** WhatsApp accepts free text only until this moment. */
      replyUntil: lastGuest ? new Date(Date.parse(lastGuest.at) + WINDOW_MS).toISOString() : null,
    };
  });

export const setInboxStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema.extend({ status: z.enum(["new", "open", "done"]) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const { error } = await (await admin())
      .from("conversations")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Fetches new Gmail messages. A mail problem is returned, not thrown. */
export const syncInbox = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ force: z.boolean().default(false) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const { syncGmail } = await import("./inbox/store.server");
    try {
      return { added: await syncGmail(data.force), error: null };
    } catch (e) {
      console.error("[inbox] gmail sync failed", e);
      return { added: 0, error: e instanceof Error ? e.message : "Gmail could not be read." };
    }
  });

export const sendInboxReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema
      .extend({
        text: z.string().trim().min(1).max(4000),
        /** The newest message on the sender's screen. */
        lastSeenId: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const sb = await admin();
    const { inboxKeys, saveMessage } = await import("./inbox/store.server");

    const [{ data: chat }, { data: recent }, keys] = await Promise.all([
      sb.from("conversations").select("id, phone, channel").eq("id", data.id).maybeSingle(),
      sb
        .from("conversation_messages")
        .select("id, sender, sent_at, metadata")
        .eq("conversation_id", data.id)
        .order("sent_at", { ascending: false })
        .limit(50),
      inboxKeys(),
    ]);
    if (!chat) throw new Error("This conversation no longer exists.");

    // Two people may have the same chat open: never answer a guest twice by accident.
    const newest = recent?.[0];
    if (newest && newest.id !== data.lastSeenId && newest.sender !== "customer")
      throw new Error("A teammate just replied to this guest. Read their reply before sending.");

    const guest = recent?.find((m) => m.sender === "customer");
    const by = String((context.claims as { email?: string }).email ?? "").slice(0, 200) || null;
    let externalId: string | null;
    let metadata: Record<string, unknown> = { by };

    if (chat.channel === "email") {
      if (!keys.gmail) throw new Error("Connect Gmail first.");
      const { emailExternalId, sendGmail } = await import("./inbox/gmail.server");
      const { replySubject } = await import("./inbox/email-text");
      const meta = (guest?.metadata ?? {}) as Record<string, string | null>;
      const subject = replySubject(meta["subject"]);
      const messageId = await sendGmail(keys.gmail.address, keys.gmail.password, {
        fromName: "TukTuk24",
        to: chat.phone,
        subject,
        text: data.text,
        replyToId: meta["message_id"],
        references: meta["references"],
      });
      externalId = emailExternalId(messageId, messageId);
      metadata = { by, subject, message_id: messageId };
    } else {
      if (!keys.whatsapp) throw new Error("Connect WhatsApp first.");
      const { sendWhatsApp, WINDOW_CLOSED } = await import("./inbox/whatsapp.server");
      if (!guest || Date.now() - Date.parse(guest.sent_at) > WINDOW_MS)
        throw new Error(WINDOW_CLOSED);
      externalId = await sendWhatsApp(keys.whatsapp, chat.phone, data.text);
    }

    try {
      await saveMessage({
        channel: chat.channel as "email" | "whatsapp",
        address: chat.phone,
        direction: "out",
        externalId,
        text: data.text,
        at: new Date().toISOString(),
        metadata,
      });
    } catch (e) {
      // It was sent. An error here would make people send it again.
      console.error("[inbox] reply sent but not saved", e);
      return { saved: false };
    }
    return { saved: true };
  });

export const connectGmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        address: z.string().trim().toLowerCase().email().max(200),
        password: z.string().max(100),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const password = data.password.replace(/\s/g, "");
    if (!/^[a-z]{16}$/i.test(password))
      throw new Error(
        "An app password has 16 letters. Your normal Google password does not work here.",
      );
    const { testGmail } = await import("./inbox/gmail.server");
    await testGmail(data.address, password);
    const { saveGatewaySecrets } = await import("./gateway-secrets.server");
    await saveGatewaySecrets("inbox_gmail", "live", { address: data.address, password });
    const { syncGmail } = await import("./inbox/store.server");
    await syncGmail(true).catch((e) => console.error("[inbox] first gmail sync failed", e));
    return { ok: true as const };
  });

/** What Meta needs from us. The verify token is made once and then kept. */
export const whatsAppSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "settings.manage");
    const { inboxKeys } = await import("./inbox/store.server");
    let token = (await inboxKeys()).verifyToken;
    if (!token) {
      token = crypto.randomUUID().replaceAll("-", "");
      const { saveGatewaySecrets } = await import("./gateway-secrets.server");
      await saveGatewaySecrets("inbox_whatsapp", "live", { verify_token: token });
    }
    const site = (process.env["SITE_URL"] || "https://tuktuk24lisbon.com").replace(/\/$/, "");
    return { url: `${site}/api/v1/webhooks/whatsapp`, token };
  });

export const connectWhatsAppNumber = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone_number_id: z
          .string()
          .trim()
          .regex(/^\d{5,30}$/, "The phone number ID is a long number."),
        business_account_id: z
          .string()
          .trim()
          .regex(/^\d{5,30}$/, "The business account ID is a long number."),
        token: z.string().trim().min(20).max(1000),
        app_secret: z.string().trim().min(16).max(200),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const { connectWhatsApp } = await import("./inbox/whatsapp.server");
    const label = await connectWhatsApp({ ...data, verify_token: "" });
    const { saveGatewaySecrets } = await import("./gateway-secrets.server");
    await saveGatewaySecrets("inbox_whatsapp", "live", { ...data, label: label || "Connected" });
    return { label };
  });

export const disconnectInbox = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ channel: z.enum(["gmail", "whatsapp"]) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const { clearGatewaySecrets } = await import("./gateway-secrets.server");
    await clearGatewaySecrets(`inbox_${data.channel}`, "live");
    return { ok: true as const };
  });
