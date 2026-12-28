import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPermission, getCallerRole } from "./roles";
import { normalizeRole, roleCan } from "./permissions";
import { groupOf, isNoReply, tidyText, type InboxGroup } from "./inbox/email-text";
import { MAX_FILE_BYTES, SENDABLE, type InboxFile } from "./inbox/files";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const GROUPS = ["guests", "companies", "travel", "other", "hidden"] as const;
const VIEWS = [
  "all",
  "todo",
  "new",
  "mine",
  "nobody",
  "whatsapp",
  "email",
  "done",
  "hidden",
] as const;
/** Automatic emails can hold login codes and password resets, so only the owner sees them. */
const OWNER_ONLY = ["gmail:auto", "gmail:other"];
const idSchema = z.object({ id: z.string().uuid() });

const fileSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    type: z.enum(SENDABLE),
    data: z
      .string()
      .max(Math.ceil(MAX_FILE_BYTES / 3) * 4, "This file is too large. The limit is 3 MB.")
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .nullable()
  .default(null);

const emailOf = (claims: unknown) =>
  String((claims as { email?: string }).email ?? "").slice(0, 200) || null;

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
  group: InboxGroup;
  subject: string | null;
  preview: string;
  lastFromUs: boolean;
  /** Email of the teammate looking after this guest. */
  assignee: string | null;
  /** Replies to this address are never read. */
  noReply: boolean;
};

export type InboxMessage = {
  id: string;
  fromGuest: boolean;
  text: string;
  subject: string | null;
  at: string;
  by: string | null;
  attachments: string[];
  /** Other people who received this email. */
  cc: string[];
  /** The files above can be opened here. */
  canOpen: boolean;
  /** Part of this email is only in Gmail. */
  partial: boolean;
  /** Written for the team; the guest never sees it. */
  note: boolean;
  /** An answer the AI assistant prepared; it was not sent. */
  draft: boolean;
  failed: string | null;
};

export const inboxConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "messages.view");
    const { inboxKeys } = await import("./inbox/store.server");
    const k = await inboxKeys();
    return {
      gmail: k.gmail?.address ?? null,
      whatsapp: k.whatsapp?.label ?? null,
      signature: k.gmail?.signature ?? "",
      assistant: (await (await import("./inbox/ai.server")).readAiSettings()).mode,
    };
  });

const isOwner = async (context: Parameters<typeof getCallerRole>[0]) =>
  roleCan(await getCallerRole(context), "settings.manage");

const LIST =
  "id, channel, phone, display_name, status, handled_by, last_message_at, source, conversation_messages(sender, body, metadata, sent_at)";

/** Conversations with their newest message, newest first. */
function listQuery(sb: Awaited<ReturnType<typeof admin>>, owner: boolean) {
  const q = sb
    .from("conversations")
    .select(LIST)
    .in("channel", ["email", "whatsapp"])
    .neq("conversation_messages.message_type", "note")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .order("sent_at", { referencedTable: "conversation_messages", ascending: false })
    .limit(1, { referencedTable: "conversation_messages" });
  return owner
    ? q
    : q
        .or(`source.is.null,source.not.in.(${OWNER_ONLY.map((v) => `"${v}"`).join(",")})`)
        .is("conversation_messages.metadata->auto", null);
}

/** Email addresses with a booking: people who write from a work address can be guests too. */
async function bookedEmails() {
  const { data } = await (await admin())
    .from("bookings")
    .select("email")
    .order("created_at", { ascending: false })
    .limit(1000);
  return new Set((data ?? []).map((b) => b.email?.trim().toLowerCase()));
}

function chatGroup(
  c: { phone: string; channel: string; source: string | null },
  booked: Set<string | undefined>,
): InboxGroup {
  if (c.source === "gmail:auto") return "other";
  return (
    GROUPS.find((g) => c.source === `gmail:${g}`) ??
    (c.channel === "whatsapp" ? "guests" : groupOf(c.phone, booked.has(c.phone)))
  );
}

type ChatRow = NonNullable<Awaited<ReturnType<typeof listQuery>>["data"]>[number];

function toChat(c: ChatRow, booked: Set<string | undefined>): InboxChat {
  const last = c.conversation_messages[0];
  const meta = last?.metadata as { subject?: string; attachments?: string[] } | null;
  return {
    id: c.id,
    channel: c.channel as InboxChat["channel"],
    address: c.phone,
    name: c.display_name || c.phone,
    status: c.status === "new" || c.status === "done" ? c.status : "open",
    at: c.last_message_at,
    group: chatGroup(c, booked),
    subject: meta?.subject?.replace(/^((re|fwd?|fw)\s*:\s*)+/i, "") || null,
    preview: (tidyText((last?.body ?? "").slice(0, 3000)) || meta?.attachments?.[0] || "")
      .replace(/\s+/g, " ")
      .slice(0, 140),
    lastFromUs: Boolean(last && last.sender !== "customer"),
    assignee: c.handled_by.includes("@") ? c.handled_by : null,
    noReply: c.channel === "email" && isNoReply(c.phone),
  };
}

export type InboxList = {
  chats: InboxChat[];
  /** There are older conversations. */
  more: boolean;
  /** Unread conversations by tab. */
  unread: Partial<Record<InboxGroup | "all", number>>;
};

export const listInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        view: z.enum(VIEWS),
        group: z.enum(["all", "guests", "companies", "travel", "other"]),
        limit: z.number().int().min(1).max(1000),
      })
      .parse(d),
  )
  .handler(async ({ context, data: { view, group, limit } }): Promise<InboxList> => {
    await assertPermission(context, "messages.view");
    const owner = await isOwner(context);
    if (group === "other" && !owner) return { chats: [], more: false, unread: {} };
    const sb = await admin();
    let q = listQuery(sb, owner);
    if (view === "hidden") q = q.eq("source", "gmail:hidden");
    else {
      q = q.or("source.is.null,source.neq.gmail:hidden");
      if (group === "other") q = q.in("source", OWNER_ONLY);
      else if (group !== "all")
        q = q.or(`source.is.null,source.not.in.(${OWNER_ONLY.map((v) => `"${v}"`).join(",")})`);
    }
    if (view === "todo") q = q.neq("status", "done");
    if (view === "new" || view === "done") q = q.eq("status", view);
    if (view === "mine") q = q.eq("handled_by", emailOf(context.claims) ?? "");
    if (view === "nobody") q = q.not("handled_by", "like", "%@%");
    if (view === "whatsapp" || view === "email") q = q.eq("channel", view);
    const [rows, news, booked] = await Promise.all([
      q.limit(limit),
      sb
        .from("conversations")
        .select("phone, channel, source")
        .eq("status", "new")
        .in("channel", ["email", "whatsapp"])
        .limit(1000),
      bookedEmails(),
    ]);
    if (rows.error) throw new Error(rows.error.message);
    const unread: InboxList["unread"] = {};
    for (const c of news.data ?? []) {
      const g = chatGroup(c, booked);
      if (g === "hidden" || (g === "other" && !owner)) continue;
      unread[g] = (unread[g] ?? 0) + 1;
      unread.all = (unread.all ?? 0) + 1;
    }
    return {
      chats: rows.data
        .map((c) => toChat(c, booked))
        .filter((c) => view === "hidden" || group === "all" || c.group === group),
      more: rows.data.length === limit && limit < 1000,
      unread,
    };
  });

/** One conversation, also when the list on screen no longer holds it. */
export const inboxChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ context, data }): Promise<InboxChat | null> => {
    await assertPermission(context, "messages.view");
    const { data: rows, error } = await listQuery(await admin(), await isOwner(context)).eq(
      "id",
      data.id,
    );
    if (error) throw new Error(error.message);
    return rows[0] ? toChat(rows[0], await bookedEmails()) : null;
  });

async function assertChatVisible(context: Parameters<typeof getCallerRole>[0], id: string) {
  await assertPermission(context, "messages.view");
  if (await isOwner(context)) return;
  const { data } = await (await admin())
    .from("conversations")
    .select("source")
    .eq("id", id)
    .maybeSingle();
  if (!data || OWNER_ONLY.includes(data.source ?? ""))
    throw new Error("Only the owner can open this conversation.");
}

/** Brings in older emails, a part at a time. The page calls it until `done`. */
export const importInboxHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "messages.view");
    const { importHistory } = await import("./inbox/store.server");
    const h = await importHistory();
    return { done: h?.done ?? true, read: h?.read ?? 0, total: h?.total ?? 0 };
  });

export const readInboxChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema.extend({ limit: z.number().int().min(1).max(1000).default(100) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertChatVisible(context, data.id);
    let q = (await admin())
      .from("conversation_messages")
      .select("id, sender, body, sent_at, message_type, metadata")
      .eq("conversation_id", data.id);
    if (!(await isOwner(context))) q = q.is("metadata->auto", null);
    const { data: rows, error } = await q.order("sent_at", { ascending: false }).limit(data.limit);
    if (error) throw new Error(error.message);
    const { whatsAppMedia } = await import("./inbox/whatsapp.server");
    const messages = (rows ?? []).reverse().map((m): InboxMessage => {
      const meta = (m.metadata ?? {}) as Record<string, any>;
      const media = whatsAppMedia(meta["wa"]);
      return {
        id: m.id,
        fromGuest: m.sender === "customer",
        // The file itself is listed below, so "[Photo]" is not needed here.
        text: media
          ? (m.body ?? "").replace(/^\[[^\]]*\]\s*/, "")
          : meta["message_id"] && !meta["by"]
            ? tidyText(m.body ?? "")
            : (m.body ?? ""),
        subject: meta["subject"] ?? null,
        at: m.sent_at,
        by: meta["by"] ?? null,
        attachments: media ? [media.name] : (meta["attachments"] ?? []),
        cc: meta["cc"] ?? [],
        canOpen: Boolean(media || meta["message_id"]),
        partial: Boolean(meta["partial"]),
        note: m.message_type === "note",
        draft: Boolean(meta["draft"]),
        failed: meta["failed"] ?? null,
      };
    });
    const lastGuest = messages.filter((m) => m.fromGuest).at(-1);
    return {
      messages,
      /** There are older messages. */
      more: messages.length === data.limit && data.limit < 1000,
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

/** Moves an email conversation to another tab, when it was sorted wrongly. */
export const moveInboxChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idSchema.extend({ group: z.enum(GROUPS) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, data.group === "other" ? "settings.manage" : "messages.view");
    await assertChatVisible(context, data.id);
    const sb = await admin();
    const { data: chat } = await sb
      .from("conversations")
      .select("source")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await sb
      .from("conversations")
      .update({
        source: `gmail:${data.group}`,
        ...(data.group === "hidden"
          ? { status: "done" }
          : chat?.source === "gmail:hidden"
            ? { status: "open" }
            : {}),
      })
      .eq("id", data.id)
      .eq("channel", "email");
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

async function staff() {
  const sb = await admin();
  const [roles, people] = await Promise.all([
    sb.from("user_roles").select("user_id, role"),
    sb.from("profiles").select("id, email, full_name"),
  ]);
  if (roles.error || people.error) throw new Error("The team could not be loaded.");
  const allowed = new Set(
    roles.data.filter((r) => roleCan(normalizeRole(r.role), "messages.view")).map((r) => r.user_id),
  );
  return people.data.flatMap((p) =>
    p.email && allowed.has(p.id)
      ? [{ id: p.id, email: p.email, name: p.full_name?.trim() || p.email.split("@")[0]! }]
      : [],
  );
}

/** Teammates who can look after a conversation. */
export const inboxTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "messages.view");
    return (await staff()).map(({ email, name }) => ({ email, name }));
  });

/** Conversations with these words in a name, address, subject or message. */
export const searchInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().min(2).max(100) }).parse(d))
  .handler(async ({ context, data }): Promise<InboxChat[]> => {
    await assertPermission(context, "messages.view");
    const owner = await isOwner(context);
    const sb = await admin();
    const like = `%${data.q.replace(/[\\%_]/g, "\\$&")}%`;
    const inMessages = (column: string) => {
      const q = sb.from("conversation_messages").select("conversation_id").ilike(column, like);
      return (owner ? q : q.is("metadata->auto", null))
        .order("sent_at", { ascending: false })
        .limit(300);
    };
    const [bodies, subjects, names, addresses] = await Promise.all([
      inMessages("body"),
      inMessages("metadata->>subject"),
      sb.from("conversations").select("id").ilike("display_name", like).limit(100),
      sb.from("conversations").select("id").ilike("phone", like).limit(100),
    ]);
    const error = bodies.error ?? subjects.error ?? names.error ?? addresses.error;
    if (error) throw new Error(error.message);
    const ids = [
      ...new Set([
        ...names.data!.map((c) => c.id),
        ...addresses.data!.map((c) => c.id),
        ...[...bodies.data!, ...subjects.data!].map((m) => m.conversation_id),
      ]),
    ].slice(0, 150);
    if (!ids.length) return [];
    const { data: rows, error: failed } = await listQuery(sb, owner).in("id", ids);
    if (failed) throw new Error(failed.message);
    const booked = await bookedEmails();
    return rows.map((c) => toChat(c, booked));
  });

/** Added under every email sent from here. */
export const setInboxSignature = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ text: z.string().trim().max(600) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const { inboxKeys } = await import("./inbox/store.server");
    if (!(await inboxKeys()).gmail) throw new Error("Connect Gmail first.");
    const { saveGatewaySecrets } = await import("./gateway-secrets.server");
    await saveGatewaySecrets("inbox_gmail", "live", { signature: data.text });
    return { ok: true as const };
  });

/** How a guest sees an email from this inbox. Nothing is sent. */
export const previewInboxEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ signature: z.string().trim().max(600) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const { brandHtml } = await import("./inbox/email-brand.server");
    const text =
      "Hi Anna,\n\nThank you for your message. Our Belém Tour takes 2 hours and costs €70 per person, so €140 for the two of you.\n\nYou can see the free times and book here:\nhttps://tuktuk24lisbon.com/tours/belem-tour-2h\n\nSee you soon in Lisbon!";
    return { html: await brandHtml(signed(text, data.signature)) };
  });

const signed = (text: string, signature?: string) =>
  signature ? `${text}\n\n-- \n${signature}` : text;

/** Shows the team who looks after a conversation. Null frees it again. */
export const assignInboxChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema.extend({ email: z.string().email().max(200).nullable() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const sb = await admin();
    const person = data.email && (await staff()).find((p) => p.email === data.email);
    if (data.email && !person) throw new Error("This person is not in your team any more.");
    const { data: chat, error } = await sb
      .from("conversations")
      .update({ handled_by: data.email ?? "human" })
      .eq("id", data.id)
      .select("phone, display_name")
      .maybeSingle();
    if (error) throw new Error(error.message);
    const by = emailOf(context.claims);
    if (chat && person && person.email !== by) {
      const { sendAdminPush } = await import("./push.server");
      await sendAdminPush(
        sb,
        {
          title: `For you: ${chat.display_name || chat.phone}`,
          body: `${by?.split("@")[0] ?? "A teammate"} asked you to handle this conversation.`,
          url: `/admin/inbox?chat=${data.id}`,
          tag: `assign-${data.id}`,
        },
        { userId: person.id },
      );
    }
    return { ok: true as const };
  });

/** A note for the team. It is never sent to the guest. */
export const addInboxNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema.extend({ text: z.string().trim().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const { error } = await (await admin()).from("conversation_messages").insert({
      conversation_id: data.id,
      sender: "system",
      body: data.text,
      message_type: "note",
      metadata: { by: emailOf(context.claims) },
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** This guest's bookings, found by email address or phone number. */
export const inboxGuestBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => idSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    if (!roleCan(await getCallerRole(context), "bookings.view")) return [];
    const sb = await admin();
    const { data: chat } = await sb
      .from("conversations")
      .select("phone, channel")
      .eq("id", data.id)
      .maybeSingle();
    if (!chat) return [];
    const { data: rows, error } = await sb
      .from("bookings")
      .select(
        "id, booking_reference, customer_name, email, phone, tour_title, travel_date, travel_time, guests, status, payment_status, pickup_type, pickup_place_name, pickup_address, pickup_latitude, pickup_longitude, meetup_point_name, meetup_point_address",
      )
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    // Phone numbers are typed in many ways; the last nine digits are the same in all.
    const tail = (p: string | null) => {
      const d = (p ?? "").replace(/\D/g, "");
      return d.length >= 9 ? d.slice(-9) : null;
    };
    const phone = chat.channel === "whatsapp" ? tail(chat.phone) : null;
    return (rows ?? [])
      .filter((b) =>
        chat.channel === "email"
          ? b.email?.trim().toLowerCase() === chat.phone
          : phone !== null && tail(b.phone) === phone,
      )
      .slice(0, 5);
  });

/** Opens one file from an email or WhatsApp message. */
export const openInboxFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    idSchema.extend({ index: z.number().int().min(0).max(9) }).parse(d),
  )
  .handler(async ({ context, data }): Promise<InboxFile> => {
    await assertPermission(context, "messages.view");
    const { data: row } = await (await admin())
      .from("conversation_messages")
      .select("conversation_id, metadata")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("This message no longer exists.");
    await assertChatVisible(context, row.conversation_id);
    const meta = (row.metadata ?? {}) as Record<string, any>;
    if (meta["auto"] && !(await isOwner(context)))
      throw new Error("Only the owner can open this file.");
    const { inboxKeys } = await import("./inbox/store.server");
    const keys = await inboxKeys();
    const { fetchWhatsAppFile, whatsAppMedia } = await import("./inbox/whatsapp.server");
    const media = whatsAppMedia(meta["wa"]);
    if (media) {
      if (!keys.whatsapp) throw new Error("Connect WhatsApp first.");
      return fetchWhatsAppFile(keys.whatsapp, media);
    }
    if (!keys.gmail) throw new Error("Connect Gmail first.");
    const { fetchGmailFile } = await import("./inbox/gmail.server");
    return fetchGmailFile(
      keys.gmail.address,
      keys.gmail.password,
      String(meta["message_id"] ?? ""),
      data.index,
    );
  });

/** Starts a conversation by email. */
export const sendNewEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        to: z.string().trim().toLowerCase().email().max(200),
        subject: z.string().trim().min(1).max(200),
        // Longer than a reply: a forwarded email is inside.
        text: z.string().trim().min(1).max(20_000),
        file: fileSchema,
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "messages.view");
    const { inboxKeys, saveMessage } = await import("./inbox/store.server");
    const { gmail } = await inboxKeys();
    if (!gmail) throw new Error("Connect Gmail first.");
    const { emailExternalId, sendGmail } = await import("./inbox/gmail.server");
    const messageId = await sendGmail(gmail.address, gmail.password, {
      fromName: "TukTuk24",
      ...data,
      text: signed(data.text, gmail.signature),
    });
    try {
      await saveMessage({
        channel: "email",
        address: data.to,
        direction: "out",
        start: true,
        externalId: emailExternalId(messageId, messageId),
        text: data.text,
        at: new Date().toISOString(),
        metadata: {
          by: emailOf(context.claims),
          subject: data.subject,
          message_id: messageId,
          attachments: data.file ? [data.file.name] : [],
        },
      });
      const { data: chat } = await (await admin())
        .from("conversations")
        .select("id")
        .eq("phone", data.to)
        .eq("channel", "email")
        .maybeSingle();
      return { saved: true, id: chat?.id ?? null };
    } catch (e) {
      console.error("[inbox] email sent but not saved", e);
      return { saved: false, id: null };
    }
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
        text: z.string().trim().max(4000),
        file: fileSchema,
        /** Also answer the other people in the email. */
        toAll: z.boolean().default(false),
        /** The newest message on the sender's screen, notes not counted. */
        lastSeenId: z.string().uuid().nullable(),
      })
      .refine((v) => v.text || v.file, "Write a message or add a file.")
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
        .neq("message_type", "note")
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
    const by = emailOf(context.claims);
    const attachments = data.file ? [data.file.name] : [];
    if (data.file && chat.channel === "whatsapp" && data.text.length > 1024)
      throw new Error(
        "With a file, WhatsApp allows up to 1,024 letters. Send the text separately.",
      );
    let externalId: string | null;
    let metadata: Record<string, unknown> = { by, attachments };

    if (chat.channel === "email") {
      if (!keys.gmail) throw new Error("Connect Gmail first.");
      if (isNoReply(chat.phone))
        throw new Error("Nobody reads replies to this address. Answer on the travel site.");
      const { emailExternalId, sendGmail } = await import("./inbox/gmail.server");
      const { replySubject } = await import("./inbox/email-text");
      const meta = ((guest ?? newest)?.metadata ?? {}) as Record<string, string | null>;
      const subject = replySubject(meta["subject"]);
      const cc = data.toAll ? ((guest?.metadata as { cc?: string[] } | null)?.cc ?? []) : [];
      const messageId = await sendGmail(keys.gmail.address, keys.gmail.password, {
        fromName: "TukTuk24",
        to: chat.phone,
        cc,
        subject,
        text: signed(data.text, keys.gmail.signature),
        file: data.file,
        replyToId: meta["message_id"],
        references: meta["references"],
      });
      externalId = emailExternalId(messageId, messageId);
      metadata = { by, attachments, subject, cc, message_id: messageId };
    } else {
      if (!keys.whatsapp) throw new Error("Connect WhatsApp first.");
      const { sendWhatsApp, sendWhatsAppFile, WINDOW_CLOSED } =
        await import("./inbox/whatsapp.server");
      if (!guest || Date.now() - Date.parse(guest.sent_at) > WINDOW_MS)
        throw new Error(WINDOW_CLOSED);
      externalId = data.file
        ? await sendWhatsAppFile(keys.whatsapp, chat.phone, data.file, data.text.slice(0, 1024))
        : await sendWhatsApp(keys.whatsapp, chat.phone, data.text);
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
    if (data.channel === "gmail") {
      await clearGatewaySecrets("inbox_history", "live");
      const { setWatchLogin } = await import("./inbox/watch.server");
      await setWatchLogin(null);
    }
    await clearGatewaySecrets(`inbox_${data.channel}`, "live");
    return { ok: true as const };
  });

export const inboxAssistant = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPermission(context, "settings.manage");
    return (await import("./inbox/ai.server")).readAiSettings();
  });

export const saveInboxAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        mode: z.enum(["off", "drafts", "auto"]),
        delay_minutes: z.number().int().min(0).max(720),
        facts: z.string().trim().max(6000),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    const { readAiSettings } = await import("./inbox/ai.server");
    const before = await readAiSettings();
    const now = new Date().toISOString();
    const { error } = await (
      await admin()
    )
      .from("inbox_ai_settings")
      .update({
        ...data,
        updated_at: now,
        updated_by: emailOf(context.claims),
        // Emails that were already waiting stay with the team.
        ...(before.mode !== data.mode ? { enabled_at: now } : {}),
      })
      .eq("id", true);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Shows what the assistant would answer. Nothing is sent. */
export const tryInboxAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ text: z.string().trim().min(3).max(2000) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertPermission(context, "settings.manage");
    return (await import("./inbox/ai.server")).tryAi(data.text);
  });
