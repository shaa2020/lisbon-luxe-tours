import { useRef, useState, type ReactNode } from "react";
import { FileText, Loader2, Mail, MessageCircle, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { MAX_FILE_BYTES, SENDABLE, type InboxFile } from "@/lib/inbox/files";

export const ghost =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-50";
/** Pop-ups at the bottom would cover the Send button. */
export const nearTop = { position: "top-center" } as const;
export const iconButton =
  "grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-accent disabled:opacity-50";

export const clock = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";

export function ChannelIcon({ channel }: { channel: "email" | "whatsapp" }) {
  const wa = channel === "whatsapp";
  const Icon = wa ? MessageCircle : Mail;
  return (
    <span
      title={wa ? "WhatsApp" : "Email"}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
        wa ? "bg-[#e3f5ea] text-[#0f6b3a]" : "bg-muted text-foreground"
      }`}
    >
      <Icon className="h-4 w-4" />
      <span className="sr-only">{wa ? "WhatsApp" : "Email"}</span>
    </span>
  );
}

/** Heading for a day: Today, Yesterday, or the date. */
export function dayName(iso: string) {
  const d = new Date(iso);
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }),
  });
}

/** Tracking links can be hundreds of characters long; the site name says enough. */
function shortLink(url: string) {
  const plain = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return plain.length > 42 ? `${plain.slice(0, 40)}…` : plain;
}

/** *word* is how bold text arrives in plain emails and WhatsApp. */
const withBold = (text: string) =>
  text
    .split(/(?<![\w*])\*(\S(?:[^*\n]{0,200}\S)?)\*(?![\w*])/g)
    .map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));

/** Text with working web links and bold words. Everything else stays plain text. */
export function LinkedText({ text }: { text: string }): ReactNode {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
    if (i % 2 === 0) return <span key={i}>{withBold(part)}</span>;
    const url = part.replace(/[.,;:!?)\]]+$/, "");
    return (
      <span key={i}>
        <a
          href={url}
          title={url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {shortLink(url)}
        </a>
        {part.slice(url.length)}
      </span>
    );
  });
}

async function readFile(file: File): Promise<InboxFile> {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("This file could not be read."));
    reader.readAsDataURL(file);
  });
  return { name: file.name.slice(0, 150), type: file.type, data: url.slice(url.indexOf(",") + 1) };
}

/** Phone photos are often over the limit, so they are made smaller first. */
async function shrinkPhoto(file: File): Promise<File> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("This photo could not be read.");
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** `onBusy` says when a photo is still being prepared, so nothing is sent without it. */
export function AttachButton({
  onPick,
  onBusy,
}: {
  onPick: (f: InboxFile) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pick = async (chosen: File | undefined) => {
    if (!chosen) return;
    setBusy(true);
    onBusy(true);
    try {
      const photo = chosen.type.startsWith("image/");
      const ok = (SENDABLE as readonly string[]).includes(chosen.type);
      const file = photo && (!ok || chosen.size > 1_000_000) ? await shrinkPhoto(chosen) : chosen;
      if (!photo && !ok) throw new Error("You can send photos and PDF files.");
      if (file.size > MAX_FILE_BYTES) throw new Error("This file is too large. The limit is 3 MB.");
      onPick(await readFile(file));
    } catch (e) {
      toast.error(
        e instanceof Error && e.message ? e.message : "This file could not be read.",
        nearTop,
      );
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label="Photo or PDF"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className={iconButton}
        aria-label="Add a photo or PDF"
        title="Add a photo or PDF"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
      </button>
    </>
  );
}

export function PickedFile({ file, onRemove }: { file: InboxFile; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-card py-1 pl-1 pr-1 text-sm">
      {file.type.startsWith("image/") ? (
        <img
          src={`data:${file.type};base64,${file.data}`}
          alt=""
          className="h-9 w-9 rounded-md object-cover"
        />
      ) : (
        <FileText className="ml-1.5 h-5 w-5 shrink-0" />
      )}
      <span className="truncate">{file.name}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-md hover:bg-accent"
      >
        <X className="h-4 w-4" />
      </button>
    </span>
  );
}
