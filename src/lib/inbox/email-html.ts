/** The TukTuk24 look of every email the inbox sends. Tables and inline styles, as email apps need. */

export type EmailBrand = {
  phone: string;
  whatsapp: string;
  instagram: string | null;
  address: string;
};

const SITE = "https://tuktuk24lisbon.com";
const FONT = "font-family:Arial,Helvetica,sans-serif";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const LINK = /(https?:\/\/[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

/** Safe HTML from typed text: links work, empty lines become paragraphs. */
function paragraphs(text: string, style: string): string {
  const line = (s: string) =>
    s
      .split(LINK)
      .map((part, i) => {
        if (i % 2 === 0) return escapeHtml(part);
        // A full stop after a link belongs to the sentence.
        const end = /[.,;:!?)\]]*$/.exec(part)![0];
        const url = part.slice(0, part.length - end.length);
        const href = url.startsWith("http") ? url : `mailto:${url}`;
        return `<a href="${escapeHtml(href)}" style="color:#c71f16;word-break:break-word">${escapeHtml(url)}</a>${end}`;
      })
      .join("");
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="${style}">${p.split("\n").map(line).join("<br>")}</p>`)
    .join("");
}

/** `small` is the signature, or the line that says an AI wrote the email. */
export function brandedEmail(message: string, small: string, brand: EmailBrand): string {
  const link = (href: string, text: string) =>
    `<a href="${escapeHtml(href)}" style="color:#111111;font-weight:bold;text-decoration:none;white-space:nowrap">${escapeHtml(text)}</a>`;
  const contacts = [
    link(`tel:${brand.phone.replace(/[^\d+]/g, "")}`, brand.phone),
    link(`https://wa.me/${brand.whatsapp.replace(/\D/g, "")}`, "WhatsApp"),
    ...(brand.instagram ? [link(brand.instagram, "Instagram")] : []),
    link(SITE, "tuktuk24lisbon.com"),
  ].join(' <span style="color:#b5b5b5">&nbsp;|&nbsp;</span> ');

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background-color:#f3f3f3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f3f3"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff">
<tr><td bgcolor="#111111" style="background-color:#111111;border-bottom:4px solid #E1251B;padding:18px 24px">
<a href="${SITE}" style="text-decoration:none"><img src="${SITE}/brand/tuktuk24-logo-email.png" width="124" height="30" alt="TukTuk24" style="display:block;border:0;color:#ffffff;${FONT};font-size:20px;font-weight:bold"></a>
</td></tr>
<tr><td style="padding:28px 24px 12px">
${paragraphs(message, `margin:0 0 16px;${FONT};font-size:16px;line-height:25px;color:#222222`)}
${small ? paragraphs(small, `margin:20px 0 12px;${FONT};font-size:14px;line-height:21px;color:#5f5f5f`) : ""}
</td></tr>
<tr><td style="padding:0 24px 24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e3e3e3;padding-top:16px;${FONT};font-size:13px;line-height:22px;color:#6b6b6b">
<strong style="color:#111111">Private electric tuk tuk tours in Lisbon</strong><br>
${contacts}<br>
${escapeHtml(brand.address)}
</td></tr></table>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

/** Splits an outgoing text into the message and what stands under it. */
export function splitSmall(text: string, automatic?: boolean): [string, string] {
  const mark = automatic ? "\n\n" : "\n\n-- \n";
  const at = text.lastIndexOf(mark);
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + mark.length)];
}
