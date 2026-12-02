// Email delivery via Resend (https://resend.com). Replaces the Lovable email API.
// Configure on Vercel:
//   RESEND_API_KEY – Resend dashboard → API keys
//   EMAIL_FROM     – optional override of the From header, e.g.
//                    "TukTuk24 <bookings@notify.tuktuk24lisbon.com>". The domain must be
//                    verified in Resend. When unset, the queued message's own `from` is used.
//   SITE_URL       – public origin used for List-Unsubscribe links.

export class EmailSendError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "EmailSendError";
  }
}

export type OutgoingEmail = {
  to: string;
  from?: string;
  reply_to?: string;
  subject: string;
  html?: string;
  text?: string;
  idempotency_key?: string;
  unsubscribe_token?: string;
  label?: string;
};

export function emailProviderConfigured(): boolean {
  return Boolean(process.env["RESEND_API_KEY"]);
}

export async function sendEmail(msg: OutgoingEmail): Promise<{ id: string | null }> {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) throw new EmailSendError("RESEND_API_KEY is not configured", 403);

  const from = process.env["EMAIL_FROM"] || msg.from;
  if (!from) throw new EmailSendError("No sender address (set EMAIL_FROM)", 403);

  const headers: Record<string, string> = {};
  if (msg.unsubscribe_token) {
    const site = (process.env["SITE_URL"] || "https://tuktuk24lisbon.com").replace(/\/+$/, "");
    const url = `${site}/email/unsubscribe?token=${encodeURIComponent(msg.unsubscribe_token)}`;
    headers["List-Unsubscribe"] = `<${url}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(msg.idempotency_key ? { "Idempotency-Key": msg.idempotency_key.slice(0, 256) } : {}),
    },
    body: JSON.stringify({
      from,
      to: [msg.to],
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      ...(msg.reply_to ? { reply_to: msg.reply_to } : {}),
      ...(Object.keys(headers).length ? { headers } : {}),
      ...(msg.label
        ? { tags: [{ name: "label", value: msg.label.replace(/[^\w-]/g, "_").slice(0, 256) }] }
        : {}),
    }),
  });

  const body = await res.text();
  if (!res.ok) {
    const retryAfter = Number(res.headers.get("retry-after"));
    throw new EmailSendError(
      `Email send failed (${res.status}): ${body.slice(0, 300)}`,
      // Treat bad sender/domain configuration as permanent, like the old API's 403.
      res.status === 401 ? 403 : res.status,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    );
  }
  try {
    return { id: (JSON.parse(body) as { id?: string }).id ?? null };
  } catch {
    return { id: null };
  }
}
