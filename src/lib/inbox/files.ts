/** A file in the inbox. `data` is base64. */
export type InboxFile = { name: string; type: string; data: string };

/** The website's host limits how much one request can carry. */
export const MAX_FILE_BYTES = 3_000_000;

/** What the team can send. WhatsApp and every mail app can open these. */
export const SENDABLE = ["image/jpeg", "image/png", "application/pdf"] as const;

/** Pictures that are safe to show inside the page. Anything else is downloaded. */
export const isPicture = (type: string) => /^image\/(jpeg|png|webp|gif)$/.test(type.split(";")[0]!);
