/** WhatsApp Cloud API (Meta) for the team inbox. Server only. */
const GRAPH = "https://graph.facebook.com/v23.0";

export type WhatsAppKeys = {
  phone_number_id: string;
  business_account_id: string;
  token: string;
  app_secret: string;
  verify_token: string;
};

async function graph(token: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${GRAPH}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const code = json?.error?.code;
    if (code === 190) throw new Error("Meta did not accept the access token. Create a new one.");
    if (code === 131047) throw new Error(WINDOW_CLOSED);
    const message = String(json?.error?.message ?? `error ${res.status}`);
    throw new Error(`WhatsApp: ${message.replaceAll(token, "…").slice(0, 250)}`);
  }
  return json;
}

export const WINDOW_CLOSED =
  "WhatsApp only allows replies here within 24 hours of the guest's last message.";

/** Checks the keys and asks Meta to send this account's messages to our webhook. */
export async function connectWhatsApp(keys: WhatsAppKeys): Promise<string> {
  const phone = await graph(
    keys.token,
    `${encodeURIComponent(keys.phone_number_id)}?fields=display_phone_number,verified_name`,
  );
  await graph(keys.token, `${encodeURIComponent(keys.business_account_id)}/subscribed_apps`, {});
  return [phone.verified_name, phone.display_phone_number].filter(Boolean).join(" · ");
}

export async function sendWhatsApp(keys: WhatsAppKeys, to: string, text: string) {
  const json = await graph(keys.token, `${encodeURIComponent(keys.phone_number_id)}/messages`, {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: to.replace(/\D/g, ""),
    type: "text",
    text: { body: text, preview_url: true },
  });
  return (json.messages?.[0]?.id as string | undefined) ?? null;
}

const LABELS: Record<string, string> = {
  image: "Photo",
  video: "Video",
  audio: "Voice message",
  document: "Document",
  sticker: "Sticker",
  location: "Location",
  contacts: "Contact card",
};

/** Readable text for any kind of WhatsApp message. */
export function whatsAppText(msg: any): string {
  const type = String(msg?.type ?? "text");
  if (type === "text") return msg.text?.body ?? "";
  if (type === "button") return msg.button?.text ?? "";
  if (type === "interactive")
    return msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title ?? "";
  if (type === "reaction") return msg.reaction?.emoji ? `Reacted ${msg.reaction.emoji}` : "";
  if (type === "location" && msg.location)
    return `Location: https://maps.google.com/?q=${Number(msg.location.latitude)},${Number(msg.location.longitude)}`;
  const caption = msg[type]?.caption;
  return `[${LABELS[type] ?? "Message this inbox can't show"}]${caption ? ` ${caption}` : ""}`;
}
