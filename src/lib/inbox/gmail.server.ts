/**
 * Gmail for the team inbox: reads over IMAP and sends over SMTP with a Google
 * "app password". Server only. The password never reaches the browser.
 */
import tls from "node:tls";
import PostalMime, { type Attachment } from "postal-mime";
import { cleanBody, htmlToText, isAutomated, isTravelNotice, threadHeaders } from "./email-text";
import { MAX_FILE_BYTES, type InboxFile } from "./files";

const IMAP = { host: "imap.gmail.com", port: 993 };
const SMTP = { host: "smtp.gmail.com", port: 465 };
const STEP_TIMEOUT = 20_000;
/** Files are fetched when someone opens them, so a large email is first read in part. */
const MAX_BYTES = 1_000_000;
const DAYS_BACK = 14;
const MAX_PER_SYNC = 25;

export const BAD_LOGIN =
  "Google did not accept this email and app password. Check both, and make sure 2-Step Verification is on.";

class Conn {
  private buf: Buffer = Buffer.alloc(0);
  private wake: (() => void) | null = null;
  private error: Error | null = null;

  private constructor(private socket: tls.TLSSocket) {
    socket.on("data", (d: Buffer) => {
      this.buf = Buffer.concat([this.buf, d]);
      this.wake?.();
    });
    const fail = (e: Error) => {
      this.error ??= e;
      this.wake?.();
    };
    socket.on("error", fail);
    socket.on("close", () => fail(new Error("The mail server closed the connection.")));
  }

  static open({ host, port }: { host: string; port: number }): Promise<Conn> {
    return new Promise((resolve, reject) => {
      const socket = tls.connect({ host, port, servername: host });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error("The mail server did not answer. Please try again."));
      }, STEP_TIMEOUT);
      socket.once("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
      socket.once("secureConnect", () => {
        clearTimeout(timer);
        resolve(new Conn(socket));
      });
    });
  }

  private async more() {
    if (this.error) throw this.error;
    let timer: ReturnType<typeof setTimeout> | undefined;
    await new Promise<void>((resolve, reject) => {
      this.wake = resolve;
      timer = setTimeout(
        () => reject(new Error("The mail server did not answer. Please try again.")),
        STEP_TIMEOUT,
      );
    }).finally(() => {
      clearTimeout(timer);
      this.wake = null;
    });
  }

  async line(): Promise<string> {
    for (;;) {
      const i = this.buf.indexOf("\r\n");
      if (i >= 0) {
        const s = this.buf.toString("latin1", 0, i);
        this.buf = this.buf.subarray(i + 2);
        return s;
      }
      await this.more();
    }
  }

  async bytes(n: number): Promise<Buffer> {
    while (this.buf.length < n) await this.more();
    const out = Buffer.from(this.buf.subarray(0, n));
    this.buf = this.buf.subarray(n);
    return out;
  }

  write(s: string) {
    this.socket.write(s);
  }
  close() {
    this.socket.destroy();
  }
}

type Reply = { text: string; literals: Buffer[] };
type Cmd = (line: string) => Promise<Reply[]>;

const quote = (s: string) => `"${s.replace(/[\\"]/g, "\\$&")}"`;

/**
 * One IMAP reply. Message contents come as counted blocks and are read by
 * length, so text inside an email can never pass for a server answer.
 */
async function readReply(c: Conn): Promise<Reply> {
  let text = "";
  const literals: Buffer[] = [];
  for (;;) {
    const part = await c.line();
    const size = /\{(\d+)\}$/.exec(part);
    text += part;
    if (!size) return { text, literals };
    literals.push(await c.bytes(Number(size[1])));
  }
}

async function withImap<T>(user: string, pass: string, fn: (cmd: Cmd) => Promise<T>): Promise<T> {
  const c = await Conn.open(IMAP);
  try {
    await c.line();
    let n = 0;
    const cmd: Cmd = async (line) => {
      const tag = `T${++n}`;
      c.write(`${tag} ${line}\r\n`);
      const replies: Reply[] = [];
      for (;;) {
        const r = await readReply(c);
        if (!r.text.startsWith(`${tag} `)) {
          replies.push(r);
          continue;
        }
        if (r.text.startsWith(`${tag} OK`)) return replies;
        if (n === 1) throw new Error(BAD_LOGIN);
        throw new Error(`Gmail: ${r.text.slice(tag.length + 1, 160)}`);
      }
    };
    await cmd(`LOGIN ${quote(user)} ${quote(pass)}`);
    return await fn(cmd);
  } finally {
    c.close();
  }
}

export async function testGmail(user: string, pass: string) {
  await withImap(user, pass, (cmd) => cmd("EXAMINE INBOX"));
}

/** The folder name at the end of an IMAP LIST line, with or without quotes. */
function mailboxName(line: string): string | null {
  const quoted = /"((?:[^"\\]|\\.)*)"$/.exec(line)?.[1];
  return quoted?.replace(/\\(.)/g, "$1") ?? / (\S+)$/.exec(line)?.[1] ?? null;
}

export type MailItem = {
  direction: "in" | "out";
  /** The guest's address, whichever way the email went. */
  address: string;
  name: string | null;
  externalId: string;
  text: string;
  subject: string | null;
  messageId: string | null;
  references: string | null;
  at: string;
  seen: boolean;
  attachments: string[];
  /** Other people in this email, besides us and the sender. */
  cc: string[];
  /** Too large to read completely: more text or files may be in Gmail. */
  partial: boolean;
};

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function imapDate(d: Date) {
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}

const HEADERS =
  "MESSAGE-ID FROM TO SUBJECT LIST-UNSUBSCRIBE LIST-ID PRECEDENCE AUTO-SUBMITTED FEEDBACK-ID X-AUTOREPLY";

/** Same email, same id, whether it was sent from here or from the Gmail app. */
export function emailExternalId(messageId: string | null | undefined, fallback: string) {
  const id = messageId?.trim().slice(0, 300);
  return id ? `em:${id}` : `em:${fallback}`;
}

/**
 * New emails from guests, plus replies the team sent from the Gmail app.
 * `known` says which external ids are stored already, and `hasChat` which
 * addresses have a conversation: other sent emails are left alone.
 * Newsletters and other automatic mail are skipped; they stay in Gmail.
 */
export async function fetchGmail(
  user: string,
  pass: string,
  known: (ids: string[]) => Promise<Set<string>>,
  hasChat: (addresses: string[]) => Promise<Set<string>>,
): Promise<MailItem[]> {
  const me = user.toLowerCase();
  const since = imapDate(new Date(Date.now() - DAYS_BACK * 86_400_000));

  return withImap(user, pass, async (cmd) => {
    const items: MailItem[] = [];

    const readBox = async (box: string, direction: "in" | "out") => {
      const selected = await cmd(`EXAMINE ${quote(box)}`);
      const validity = /UIDVALIDITY (\d+)/.exec(selected.map((r) => r.text).join("\n"))?.[1] ?? "0";
      const found = await cmd(`UID SEARCH SINCE ${since}`);
      const uids = found
        .filter((r) => r.text.startsWith("* SEARCH"))
        .flatMap((r) => r.text.slice(8).trim().split(/\s+/))
        .filter((u) => /^\d+$/.test(u))
        .slice(-200);
      if (!uids.length) return;

      const heads = await cmd(
        `UID FETCH ${uids.join(",")} (UID FLAGS BODY.PEEK[HEADER.FIELDS (${HEADERS})])`,
      );
      let wanted: { uid: string; id: string; seen: boolean; to: string }[] = [];
      for (const r of heads) {
        const uid = /\bUID (\d+)/.exec(r.text)?.[1];
        const raw = r.literals[0];
        if (!uid || !raw) continue;
        const h = await PostalMime.parse(raw);
        const headers = Object.fromEntries(
          (h.headers ?? []).map((x) => [x.key.toLowerCase(), x.value]),
        );
        const from = (h.from?.address ?? "").toLowerCase();
        if (direction === "in") {
          if (!from || from === me) continue;
          if (isAutomated(from, headers) && !isTravelNotice(from, h.subject)) continue;
        }
        wanted.push({
          uid,
          id: emailExternalId(h.messageId, `${direction}:${validity}:${uid}`),
          seen: /\\Seen/i.test(r.text),
          to: h.to?.[0]?.address?.toLowerCase() ?? "",
        });
      }
      if (direction === "out") {
        const chats = await hasChat([...new Set(wanted.map((w) => w.to).filter(Boolean))]);
        for (const i of items) chats.add(i.address);
        wanted = wanted.filter((w) => chats.has(w.to));
      }
      const have = await known(wanted.map((w) => w.id));
      const todo = wanted.filter((w) => !have.has(w.id)).slice(-MAX_PER_SYNC);

      for (const w of todo) {
        const [r] = (await cmd(`UID FETCH ${w.uid} (UID BODY.PEEK[]<0.${MAX_BYTES}>)`)).filter(
          (x) => x.literals.length,
        );
        if (!r) continue;
        const mail = await PostalMime.parse(r.literals[0]!);
        const other = direction === "in" ? mail.from : mail.to?.[0];
        const address = other?.address?.toLowerCase();
        if (!address || address === me) continue;
        const date = mail.date ? new Date(mail.date) : new Date();
        const at = Number.isNaN(date.getTime()) ? new Date() : date;
        items.push({
          direction,
          address: address.slice(0, 200),
          name: other?.name?.trim().slice(0, 200) || null,
          externalId: w.id,
          text: cleanBody(mail.text || htmlToText(mail.html ?? "")).slice(0, 20_000),
          subject: mail.subject?.trim().slice(0, 300) || null,
          messageId: mail.messageId?.slice(0, 300) ?? null,
          references: mail.references?.slice(-2000) ?? null,
          // A wrong clock on the sender's side must not pin a chat to the top.
          at: new Date(Math.min(at.getTime(), Date.now())).toISOString(),
          seen: w.seen,
          attachments: files(mail.attachments).map((a) => a.filename!.slice(0, 150)),
          cc: [
            ...new Set(
              [...(mail.to ?? []), ...(mail.cc ?? [])]
                .flatMap((a) => (a.address ? [a.address.toLowerCase()] : []))
                .filter((a) => a !== me && a !== address && isAddress(a)),
            ),
          ].slice(0, 10),
          partial: r.literals[0]!.length >= MAX_BYTES,
        });
      }
    };

    await readBox("INBOX", "in");
    // The Sent folder has a different name in every language.
    const sent = (await cmd('LIST "" "*"')).find((r) => /\\Sent\b/i.test(r.text));
    const sentName = sent && mailboxName(sent.text);
    if (sentName) await readBox(sentName, "out");

    return items;
  });
}

/** Files a person attached. Logos inside signatures are left out. */
function files(attachments: Attachment[] | undefined) {
  return (attachments ?? [])
    .filter((a) => a.filename && !(a.disposition === "inline" && a.related))
    .slice(0, 10);
}

/** Downloads one file of an email, by its place in the list we saved. */
export async function fetchGmailFile(
  user: string,
  pass: string,
  messageId: string,
  index: number,
): Promise<InboxFile> {
  if (!/^<[\x21-\x7e]{1,300}>$/.test(messageId)) throw new Error("Open this file in Gmail.");
  return withImap(user, pass, async (cmd) => {
    const boxes = (await cmd('LIST "" "*"')).filter((r) => /\\(All|Sent)\b/i.test(r.text));
    const names = boxes.map((r) => mailboxName(r.text)).filter((n): n is string => Boolean(n));
    for (const box of ["INBOX", ...names]) {
      await cmd(`EXAMINE ${quote(box)}`);
      const found = await cmd(`UID SEARCH HEADER Message-ID ${quote(messageId)}`);
      const uid = /\* SEARCH (\d+)/.exec(found.map((r) => r.text).join("\n"))?.[1];
      if (!uid) continue;
      const size = /RFC822\.SIZE (\d+)/.exec(
        (await cmd(`UID FETCH ${uid} (UID RFC822.SIZE)`)).map((r) => r.text).join("\n"),
      )?.[1];
      if (Number(size) > 30_000_000) throw new Error("This email is too large. Open it in Gmail.");
      const raw = (await cmd(`UID FETCH ${uid} (UID BODY.PEEK[])`)).find((r) => r.literals.length);
      if (!raw) break;
      const mail = await PostalMime.parse(raw.literals[0]!, { attachmentEncoding: "arraybuffer" });
      const file = files(mail.attachments)[index];
      if (!file) break;
      const data = Buffer.from(file.content as ArrayBuffer);
      if (data.length > MAX_FILE_BYTES)
        throw new Error("This file is too large to open here. Open it in Gmail.");
      return { name: file.filename!, type: file.mimeType, data: data.toString("base64") };
    }
    throw new Error("This file is no longer in Gmail.");
  });
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const header = (s: string) => {
  const v = oneLine(s);
  if (/^[\x20-\x7e]*$/.test(v)) return v;
  // Encoded words may hold at most 75 characters each.
  const words: string[] = [];
  let part = "";
  for (const ch of v) {
    if (Buffer.byteLength(part + ch) > 42) {
      words.push(part);
      part = "";
    }
    part += ch;
  }
  words.push(part);
  return words.map((w) => `=?UTF-8?B?${b64(w)}?=`).join("\r\n ");
};
function mimeBody(text: string, file?: InboxFile | null): string[] {
  const wrap = (s: string) => s.match(/.{1,76}/g) ?? [];
  const body = [
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    ...wrap(b64(text.replace(/\r?\n/g, "\r\n"))),
  ];
  if (!file) return body;
  const mark = `tt24-${crypto.randomUUID()}`;
  return [
    `Content-Type: multipart/mixed; boundary="${mark}"`,
    "",
    `--${mark}`,
    ...body,
    `--${mark}`,
    `Content-Type: ${file.type}`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
    "",
    ...wrap(file.data),
    `--${mark}--`,
  ];
}
const isAddress = (s: string) => /^[^\s<>"(),:;[\]\\@]+@[^\s<>"(),:;[\]\\@]+$/.test(s);

export async function sendGmail(
  user: string,
  pass: string,
  mail: {
    fromName: string;
    to: string;
    cc?: string[];
    subject: string;
    text: string;
    replyToId?: string | null;
    references?: string | null;
    file?: InboxFile | null;
  },
): Promise<string> {
  if (!isAddress(mail.to) || !isAddress(user)) throw new Error("This email address is not valid.");
  const cc = (mail.cc ?? []).filter((a) => a !== mail.to);
  if (!cc.every(isAddress)) throw new Error("A copy address is not valid.");
  const messageId = `<${crypto.randomUUID()}@${user.split("@")[1]}>`;
  const thread = threadHeaders(mail.replyToId, mail.references);
  const message = [
    `From: "${header(mail.fromName).replace(/["\\]/g, "")}" <${user}>`,
    `To: <${mail.to}>`,
    ...(cc.length ? [`Cc: ${cc.map((a) => `<${a}>`).join(",\r\n ")}`] : []),
    `Subject: ${header(mail.subject)}`,
    `Message-ID: ${messageId}`,
    ...thread,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    "MIME-Version: 1.0",
    ...mimeBody(mail.text, mail.file),
  ].join("\r\n");

  const c = await Conn.open(SMTP);
  try {
    const step = async (line: string | null, ok: string) => {
      if (line !== null) c.write(`${line}\r\n`);
      let r = await c.line();
      while (/^\d{3}-/.test(r)) r = await c.line();
      if (r.startsWith(ok)) return;
      if (/^53[45]/.test(r)) throw new Error(BAD_LOGIN);
      throw new Error(`Gmail did not send this email: ${r.slice(0, 160)}`);
    };
    await step(null, "220");
    await step("EHLO tuktuk24lisbon.com", "250");
    await step(`AUTH PLAIN ${b64(`\0${user}\0${pass}`)}`, "235");
    await step(`MAIL FROM:<${user}>`, "250");
    for (const a of [mail.to, ...cc]) await step(`RCPT TO:<${a}>`, "250");
    await step("DATA", "354");
    await step(`${message}\r\n.`, "250");
    return messageId;
  } finally {
    c.close();
  }
}
