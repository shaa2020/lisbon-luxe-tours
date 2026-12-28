import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * Asks Gmail whether new mail arrived. Only then it calls the website, which
 * stores the emails and alerts the team. Called by pg_cron with a private key.
 */
const SITE = "https://tuktuk24lisbon.com/api/public/cron/inbox";

const same = (a: string, b: string) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return d === 0;
};
const quote = (s: string) => `"${s.replace(/[\\"]/g, "\\$&")}"`;

/** Changes whenever a new email reaches the inbox. */
async function inboxMarker(user: string, pass: string): Promise<string> {
  const conn = await Deno.connectTls({ hostname: "imap.gmail.com", port: 993 });
  const timer = setTimeout(() => conn.close(), 20_000);
  try {
    const chunk = new Uint8Array(8192);
    const dec = new TextDecoder();
    let buf = "";
    const line = async () => {
      for (;;) {
        const i = buf.indexOf("\r\n");
        if (i >= 0) {
          const s = buf.slice(0, i);
          buf = buf.slice(i + 2);
          return s;
        }
        const n = await conn.read(chunk);
        if (n === null) throw new Error("Gmail closed the connection");
        buf += dec.decode(chunk.subarray(0, n), { stream: true });
      }
    };
    const cmd = async (tag: string, text: string) => {
      const out = new TextEncoder().encode(`${tag} ${text}\r\n`);
      for (let sent = 0; sent < out.length; ) sent += await conn.write(out.subarray(sent));
      const lines: string[] = [];
      for (;;) {
        const l = await line();
        if (!l.startsWith(`${tag} `)) lines.push(l);
        else if (l.startsWith(`${tag} OK`)) return lines.join("\n");
        else throw new Error(tag === "A1" ? "Gmail refused the login" : "Gmail refused the check");
      }
    };
    await line();
    await cmd("A1", `LOGIN ${quote(user)} ${quote(pass)}`);
    const status = await cmd("A2", "STATUS INBOX (UIDNEXT UIDVALIDITY)");
    const next = /UIDNEXT (\d+)/.exec(status)?.[1];
    const validity = /UIDVALIDITY (\d+)/.exec(status)?.[1];
    if (!next || !validity) throw new Error("Unexpected answer from Gmail");
    return `${validity}:${next}`;
  } finally {
    clearTimeout(timer);
    try {
      conn.close();
    } catch {
      /* closed already */
    }
  }
}

Deno.serve(async (req) => {
  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const { data: w, error } = await sb.rpc("mail_watch_read");
  if (error || !w?.key) return new Response("Unavailable", { status: 503 });
  if (!same(req.headers.get("x-watch-key") ?? "", w.key))
    return new Response("Unauthorized", { status: 401 });
  if (!w.login) return Response.json({ connected: false });

  let marker: string | null = null;
  let problem: string | null = null;
  try {
    const now = await inboxMarker(w.login.address, w.login.password);
    if (now !== w.marker) {
      const r = await fetch(SITE, {
        method: "POST",
        headers: { "x-watch-key": w.key },
        signal: AbortSignal.timeout(50_000),
      });
      await r.body?.cancel();
      if (!r.ok) throw new Error(`The website answered ${r.status}`);
      marker = now;
    }
  } catch (e) {
    problem = e instanceof Error ? e.message : String(e);
  }
  await sb.rpc("mail_watch_report", { new_marker: marker, problem });
  return Response.json({ ok: !problem, changed: marker !== null });
});
