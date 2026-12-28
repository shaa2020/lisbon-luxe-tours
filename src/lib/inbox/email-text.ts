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
  const text = tidyText(raw.replace(/\r\n?/g, "\n"));
  let cut = text.length;
  for (const re of QUOTE_START) {
    const i = re.exec(text)?.index;
    if (i !== undefined && i < cut) cut = i;
  }
  // An email that is only a quote is still worth showing.
  return text.slice(0, cut).trim() || text;
}

/** HTML names of the characters 160 to 255, in order. */
const LATIN1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";
const ENTITIES = new Map<string, string>([
  ...LATIN1.split(" ").map((name, i): [string, string] => [name, String.fromCharCode(160 + i)]),
  ...Object.entries({
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    ndash: "–",
    mdash: "—",
    lsquo: "‘",
    rsquo: "’",
    sbquo: "‚",
    ldquo: "“",
    rdquo: "”",
    bdquo: "„",
    hellip: "…",
    bull: "•",
    euro: "€",
    trade: "™",
    rarr: "→",
    larr: "←",
    lsaquo: "‹",
    rsaquo: "›",
    ensp: " ",
    emsp: " ",
    thinsp: " ",
    zwnj: "",
    zwj: "",
    lrm: "",
    rlm: "",
  }),
]);

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,8}|[a-z]+\d*);/gi, (all, e: string) => {
    if (!e.startsWith("#")) return ENTITIES.get(e) ?? ENTITIES.get(e.toLowerCase()) ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

/** Characters nobody sees: newsletters use them to pad their preview line. */
const INVISIBLE =
  /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2064\u2800\ufeff\ufffc]/g;

/** Mail programs cut lines at about 72 characters. On a phone that gives ragged half lines. */
function joinWrappedLines(text: string): string {
  const out: string[] = [];
  let lastLength = 0;
  for (const line of text.split("\n")) {
    const first = /^\S+/.exec(line)?.[0] ?? "";
    const wrapped =
      first !== "" &&
      lastLength >= 50 &&
      lastLength <= 80 &&
      lastLength + 1 + first.length > 70 &&
      !/^([-*•–>]|\d+[.)])(\s|$)/.test(line);
    if (wrapped) out[out.length - 1] += ` ${line}`;
    else out.push(line);
    lastLength = line.length;
  }
  return out.join("\n");
}

/** Makes the text of an email readable. Running it twice changes nothing more. */
export function tidyText(raw: string): string {
  const text = decodeEntities(raw)
    .replace(INVISIBLE, "")
    // "Name <https://…>" and "[https://…]" are how links look in plain emails.
    .replace(/[<[](https?:\/\/[^\s<>\]]+)[>\]]/g, "$1")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    // Drawn lines
    .replace(/^[-_=*~#. ]{4,}$|^_ ?_$/gm, "");
  return joinWrappedLines(text)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n");
}

const ROBOT =
  /^(([^@]*[-_.+])?(no|do[-_.]?not)[-_.]?reply|mailer-daemon|postmaster|bounces?|notifications?|newsletter)([-_.+][^@]*)?@/i;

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
  /book|reserv|cancel|amend|message|question|enquir|inquir|request|mensagem|pergunta|pedido|review|listing|approv|verif|payment|payout|account/i;

/** Something the team must see from a travel site: a booking, a question, a listing. Not its newsletter. */
export function isTravelNotice(from: string, subject: string | null | undefined): boolean {
  return TRAVEL_SITE.test(from) && ABOUT_BOOKING.test(subject ?? "");
}

const SECRET =
  /\b(verification|security|log-?in|sign-?in|one-time|access|confirmation) code\b|\bc[oó]digo de (verifica|seguran|acesso|confirma)|\bpassword|palavra-passe|\bsenha\b|security alert|alerta de seguran|magic link|\bOTP\b/i;

/**
 * Kept in the owner's "Automatic" tab: newsletters, notices, login codes and
 * password resets. Bookings and questions from travel sites are for the team.
 */
export function isForOwner(
  from: string,
  subject: string | null | undefined,
  headers: Record<string, string | undefined>,
): boolean {
  if (SECRET.test(subject ?? "") && !PERSONAL_MAIL.test(from)) return true;
  return isAutomated(from, headers) && !isTravelNotice(from, subject);
}

const PERSONAL_MAIL =
  /@(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|me|mac|aol|gmx|web|proton|protonmail|pm|zoho|mail|comcast|verizon|att|sbcglobal|bellsouth|cox|charter|sapo|orange|wanadoo|free|laposte|libero|btinternet|qq|163)\.[a-z.]{2,6}$/i;

/** "hidden" is chosen by hand: mail from that sender stays out of sight. */
export type InboxGroup = "guests" | "companies" | "travel" | "other" | "hidden";

/** Which tab an email belongs to. `known`: this address has a booking. */
export function groupOf(address: string, known: boolean): InboxGroup {
  if (TRAVEL_SITE.test(address)) return "travel";
  return known || PERSONAL_MAIL.test(address) ? "guests" : "companies";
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
