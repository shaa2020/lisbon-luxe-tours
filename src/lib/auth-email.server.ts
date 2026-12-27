import * as React from "react";
import { render } from "@react-email/render";
import { emailProviderConfigured, sendEmail } from "@/lib/email/provider.server";
import { InviteEmail } from "@/lib/email-templates/invite";
import { RecoveryEmail } from "@/lib/email-templates/recovery";

const SITE_NAME = "TukTuk24";
const DEFAULT_SITE_URL = "https://tuktuk24lisbon.com";

/** True when auth e-mails go out through our own provider (Brevo/Resend), not Lovable. */
export function ownAuthEmails() {
  return emailProviderConfigured();
}

/**
 * Sign-in links may only point at our own site: the live domain, or the exact
 * address in SITE_URL. The link carries a login token, so no loose matching.
 */
function linkOrigin(origin?: string | null): string {
  const site = process.env["SITE_URL"] || DEFAULT_SITE_URL;
  try {
    const u = new URL(origin || site);
    const h = u.hostname;
    const ok =
      u.protocol === "https:" &&
      (u.origin === new URL(site).origin ||
        h === "tuktuk24lisbon.com" ||
        h.endsWith(".tuktuk24lisbon.com"));
    return ok ? u.origin : new URL(site).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/** Creates a one-time link and e-mails it. Returns the user id, or null if there is no such account. */
export async function sendAuthLink(opts: {
  type: "recovery" | "invite";
  email: string;
  origin?: string | null;
  fullName?: string | null;
}): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } =
    opts.type === "invite"
      ? await supabaseAdmin.auth.admin.generateLink({
          type: "invite",
          email: opts.email,
          options: { data: { full_name: opts.fullName ?? null } },
        })
      : await supabaseAdmin.auth.admin.generateLink({ type: "recovery", email: opts.email });
  if (error) {
    if (error.status === 404 || error.code === "user_not_found") return null;
    throw new Error(error.message);
  }

  const origin = linkOrigin(opts.origin);
  const url = `${origin}/admin/set-password?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${opts.type}`;
  const element =
    opts.type === "invite"
      ? React.createElement(InviteEmail, {
          siteName: SITE_NAME,
          siteUrl: origin,
          confirmationUrl: url,
        })
      : React.createElement(RecoveryEmail, { siteName: SITE_NAME, confirmationUrl: url });

  const log = {
    message_id: crypto.randomUUID(),
    template_name: opts.type,
    recipient_email: opts.email,
  };
  try {
    await sendEmail({
      to: opts.email,
      from: `${SITE_NAME} <noreply@tuktuk24lisbon.com>`,
      subject: opts.type === "invite" ? "You've been invited" : "Reset your password",
      html: await render(element),
      text: await render(element, { plainText: true }),
      idempotency_key: log.message_id,
    });
  } catch (e) {
    await supabaseAdmin.from("email_send_log").insert({
      ...log,
      status: "failed",
      error_message: (e instanceof Error ? e.message : String(e)).slice(0, 1000),
    });
    throw new Error("The email could not be sent. Check the email service settings.");
  }
  await supabaseAdmin.from("email_send_log").insert({ ...log, status: "sent" });
  return data.user?.id ?? null;
}
