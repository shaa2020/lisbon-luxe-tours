import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const contactInput = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  subject: z.string().trim().max(200).optional().nullable(),
  message: z.string().trim().min(1).max(2000),
  source: z.string().trim().max(60).optional().nullable(),
});

export const submitContactMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => contactInput.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyOwner } = await import("./email/owner-notify.server");

    const { data: row, error } = await supabaseAdmin
      .from("contact_messages")
      .insert({
        name: data.name,
        email: data.email.toLowerCase(),
        subject: data.subject || "Website enquiry",
        message: data.message,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    await notifyOwner(supabaseAdmin as never, {
      subject: `New enquiry from ${data.name}`,
      heading: "New website enquiry",
      intro: data.message,
      replyTo: data.email,
      label: "owner_alert",
      idempotencyKey: `contact-${row?.id ?? Date.now()}`,
      rows: [
        { label: "Name", value: data.name },
        { label: "Email", value: data.email },
        { label: "Details", value: data.subject || "Website enquiry" },
        { label: "Source", value: data.source || "Contact page" },
      ],
      ctaLabel: "Open messages",
      ctaUrl: "https://tuktuk24lisbon.com/admin/messages",
    });

    // With Gmail connected, the team answers it in the shared inbox like any email.
    let inInbox = false;
    try {
      const { inboxKeys, saveMessage } = await import("./inbox/store.server");
      if ((await inboxKeys()).gmail) {
        await saveMessage({
          channel: "email",
          address: data.email.toLowerCase(),
          name: data.name,
          direction: "in",
          externalId: `form:${row.id}`,
          text: data.message,
          at: new Date().toISOString(),
          metadata: { subject: `Website form: ${data.subject || "Website enquiry"}` },
        });
        inInbox = true;
        // It now waits in the inbox, so it should not count twice.
        await supabaseAdmin.from("contact_messages").update({ status: "read" }).eq("id", row.id);
      }
    } catch (e) {
      console.error("[contact] not copied to the inbox", e);
    }

    const { sendAdminPush } = await import("./push.server");
    await sendAdminPush(supabaseAdmin as never, {
      title: `New message from ${data.name}`,
      body: data.message.slice(0, 140),
      url: inInbox ? "/admin/inbox" : "/admin/messages",
      tag: `contact-${row?.id ?? "new"}`,
    });

    return { ok: true as const };
  });
