/** Helpers that turn raw emails into short, readable messages. No server code. */

/** Where the older, quoted part of a reply starts, in the languages guests use most. */
const QUOTE_START = [
  /^\s*On\b[^\n]{0,200}(\n[^\n]{0,200})?\bwrote\s*:\s*$/im,
  /^\s*(Em|A|El|Le|Am|Il)\s[^\n]{0,200}(\n[^\n]{0,200})?\b(escreveu|escribió|a écrit|schrieb[^\n]{0,80}|ha scritto)\s*:\s*$/im,
  /^\s*-{2,}\s*(Original Message|Forwarded message|Mensagem original|Mensaje original)/im,
  /^\s*From:\s.+\n\s*(Sent|Date):/im,
  /^>.*$/m,
];

export function cleanBody(raw: string): string {
  const text = raw.replace(/\r\n?/g, "\n");
  let cut = text.length;
  for (const re of QUOTE_START) {
    const i = re.exec(text)?.index;
    if (i !== undefined && i < cut) cut = i;
  }
  const tidy = (s: string) => s.replace(/\n{3,}/g, "\n\n").trim();
  // An email that is only a quote is still worth showing.
  return tidy(text.slice(0, cut)) || tidy(text);
}

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|[a-z]+);/gi, (all, e: string) => {
      if (!e.startsWith("#")) return ENTITIES[e.toLowerCase()] ?? all;
      const code = Number(e.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n");
}

const ROBOT =
  /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer-daemon|postmaster|bounces?|notifications?|newsletter)([-_.+][^@]*)?@/i;

/** Newsletters, notifications and out-of-office replies. */
export function isAutomated(from: string, headers: Record<string, string | undefined>): boolean {
  return (
    ROBOT.test(from) ||
    Boolean(
      headers["list-unsubscribe"] ||
      headers["list-id"] ||
      headers["feedback-id"] ||
      headers["x-autoreply"],
    ) ||
    /bulk|list|junk/i.test(headers["precedence"] ?? "") ||
    !/^(no)?$/i.test((headers["auto-submitted"] ?? "").trim())
  );
}

/** Travel sites that send bookings and guest questions from automatic addresses. */
const TRAVEL_SITE =
  /@([a-z0-9-]+\.)*(getyourguide|viator|tripadvisor|booking|airbnb|expedia|klook|civitatis|headout|tiqets)\.[a-z.]{2,6}$/i;
const ABOUT_BOOKING =
  /book|reserv|cancel|amend|message|question|enquir|inquir|request|mensagem|pergunta|pedido/i;

/** A booking or guest question from a travel site, not its newsletter. */
export function isTravelNotice(from: string, subject: string | null | undefined): boolean {
  return TRAVEL_SITE.test(from) && ABOUT_BOOKING.test(subject ?? "");
}

/** Nobody reads replies sent to these addresses. */
export const isNoReply = (address: string) => ROBOT.test(address);

export function replySubject(subject: string | null | undefined): string {
  const s = (subject ?? "").trim();
  if (!s) return "Your message to TukTuk24";
  return /^re\s*:/i.test(s) ? s : `Re: ${s}`;
}

/** Keeps the reply in the same conversation in the guest's mailbox. */
export function threadHeaders(replyToId?: string | null, references?: string | null): string[] {
  const ids = (s: string | null | undefined) => s?.match(/<[^<>\s]{1,300}>/g) ?? [];
  const last = ids(replyToId)[0];
  if (!last) return [];
  const all = [...new Set([...ids(references), last])].slice(-10);
  return [`In-Reply-To: ${last}`, `References: ${all.join("\r\n ")}`];
}
