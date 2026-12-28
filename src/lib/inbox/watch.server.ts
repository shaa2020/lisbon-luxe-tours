/** Background Gmail check (supabase/functions/mail-watch). Server only. */
import { timingSafeEqual } from "node:crypto";

type Login = { address: string; password: string };
type Watch = { key: string; login: Login | null; last_error: string | null; failures: number };

async function rpc(name: string, args?: object) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin.rpc as any).call(supabaseAdmin, name, args);
  if (error) throw new Error(error.message);
  return data;
}

export const readWatch = (): Promise<Watch> => rpc("mail_watch_read");

/** Gives the background check the Gmail login, or takes it away with null. */
export async function setWatchLogin(login: Login | null) {
  await rpc("mail_watch_set", {
    login: login && { address: login.address, password: login.password },
  });
}

/** Turns the check on for a Gmail account that was connected before it existed. */
export async function ensureWatch(login: Login) {
  const w = await readWatch();
  if (w.login?.address !== login.address || w.login.password !== login.password)
    await setWatchLogin(login);
}

export async function isWatchKey(given: string | null) {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from((await readWatch()).key);
  return a.length === b.length && timingSafeEqual(a, b);
}
