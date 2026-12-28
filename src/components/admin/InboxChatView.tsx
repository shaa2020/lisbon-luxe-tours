import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronRight,
  Loader2,
  MailOpen,
  MessageSquareText,
  Paperclip,
  Send,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { BookingCreateDialog } from "@/components/admin/BookingCreateDialog";
import { useGuestTemplates } from "@/components/admin/GuestMessages";
import {
  AttachButton,
  ChannelIcon,
  LinkedText,
  PickedFile,
  nearTop,
  ghost,
  iconButton,
} from "@/components/admin/inbox-ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addInboxNote,
  assignInboxChat,
  inboxGuestBookings,
  openInboxFile,
  readInboxChat,
  sendInboxReply,
  type InboxChat,
  type InboxMessage,
} from "@/lib/inbox.functions";
import { isPicture, type InboxFile } from "@/lib/inbox/files";
import { quickReplies } from "@/lib/inbox/quick-replies";

const draftKey = (id: string) => `tt24-inbox-draft:${id}`;
const fullTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const words = (s: string | null) => (s ?? "").replaceAll("_", " ");

export function InboxChatView({
  chat,
  connected,
  onBack,
  onStatus,
  onChanged,
}: {
  chat: InboxChat;
  connected: boolean;
  onBack: () => void;
  onStatus: (s: InboxChat["status"]) => void;
  onChanged: () => void;
}) {
  const qc = useQueryClient();
  const { user, can } = useAuth();
  const read = useServerFn(readInboxChat);
  const send = useServerFn(sendInboxReply);
  const saveNote = useServerFn(addInboxNote);
  const assign = useServerFn(assignInboxChat);
  const getBookings = useServerFn(inboxGuestBookings);
  const { data: templates = [] } = useGuestTemplates();

  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [file, setFile] = useState<InboxFile | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [mode, setMode] = useState<"reply" | "note">("reply");
  // Separate texts: a private note must never end up in a reply.
  const [draft, setDraft] = useState(() => sessionStorage.getItem(draftKey(chat.id)) ?? "");
  const [note, setNote] = useState("");
  const text = mode === "note" ? note : draft;
  const setText = mode === "note" ? setNote : setDraft;

  const thread = useQuery({
    queryKey: ["inbox-chat", chat.id],
    queryFn: () => read({ data: { id: chat.id } }),
    refetchInterval: 20_000,
  });
  const bookings = useQuery({
    queryKey: ["inbox-bookings", chat.id],
    queryFn: () => getBookings({ data: { id: chat.id } }),
    staleTime: 60_000,
  });
  const messages = thread.data?.messages ?? [];
  const lastId = messages.at(-1)?.id ?? null;
  const booking = bookings.data?.[0] ?? null;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lastId]);
  useEffect(() => {
    if (draft) sessionStorage.setItem(draftKey(chat.id), draft);
    else sessionStorage.removeItem(draftKey(chat.id));
  }, [draft, chat.id]);

  const reload = () => {
    qc.invalidateQueries({ queryKey: ["inbox-chat", chat.id] });
    onChanged();
  };
  const reply = useMutation({
    mutationFn: async () => {
      if (mode === "note") {
        await saveNote({ data: { id: chat.id, text } });
        return "Note saved";
      }
      const lastSeenId = messages.filter((m) => !m.note).at(-1)?.id ?? null;
      const r = await send({ data: { id: chat.id, text, file: file as never, lastSeenId } });
      return r.saved ? "Sent" : null;
    },
    onSuccess: (done) => {
      if (done === "Note saved") setNote("");
      else {
        setDraft("");
        setFile(null);
      }
      if (done) toast.success(done, nearTop);
      else toast.warning("Sent, but it could not be saved here. Do not send it again.", nearTop);
      reload();
    },
    onError: (e: Error) => {
      toast.error(e.message, nearTop);
      reload();
    },
  });
  const mine = Boolean(user?.email && chat.assignee === user.email);
  const take = useMutation({
    mutationFn: () => assign({ data: { id: chat.id, mine: !mine } }),
    onSuccess: onChanged,
    onError: (e: Error) => toast.error(e.message, nearTop),
  });

  const wa = chat.channel === "whatsapp";
  const until = thread.data?.replyUntil;
  const closed = wa && thread.isSuccess && (!until || Date.parse(until) < Date.now());
  const blocked = !connected
    ? `${wa ? "WhatsApp" : "Gmail"} is not connected, so you can't reply here.`
    : chat.noReply
      ? "Nobody reads replies to this address. Answer the guest on the travel site."
      : closed
        ? "The guest's last message is more than 24 hours old, so WhatsApp only allows a reply from its own app."
        : null;
  const replies = quickReplies(templates, chat.name, booking);
  const ready =
    mode === "note" ? text.trim() : (text.trim() || file) && !preparing && thread.isSuccess;

  return (
    <section
      aria-label={`Conversation with ${chat.name}`}
      className="flex min-h-0 min-w-0 flex-col max-lg:h-[calc(100dvh-190px)]"
    >
      <header className="border-b border-border">
        <div className="flex items-center gap-1 p-3 sm:gap-2">
          <button
            onClick={onBack}
            aria-label="Back to conversations"
            className={`${iconButton} lg:hidden`}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="max-sm:hidden">
            <ChannelIcon channel={chat.channel} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base">{chat.name}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {chat.name === chat.address ? (wa ? "WhatsApp" : "Email") : chat.address}
              {chat.assignee && !mine && ` · ${chat.assignee.split("@")[0]} is handling this`}
            </p>
          </div>
          <button
            onClick={() => take.mutate()}
            disabled={take.isPending}
            aria-pressed={mine}
            title={
              mine ? "You are handling this. Press to stop." : "Show the team you are handling this"
            }
            className={`${iconButton} sm:flex sm:w-auto sm:gap-2 sm:px-3 sm:text-sm sm:font-medium ${mine ? "bg-accent" : ""}`}
          >
            {mine ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            <span className="max-sm:sr-only">{mine ? "Mine" : "Take"}</span>
          </button>
          <button
            onClick={() => onStatus("new")}
            aria-label="Mark as unread"
            title="Mark as unread"
            className={iconButton}
          >
            <MailOpen className="h-4 w-4" />
          </button>
          <button
            className={ghost}
            onClick={() => onStatus(chat.status === "done" ? "open" : "done")}
          >
            <Check className="h-4 w-4" /> {chat.status === "done" ? "Reopen" : "Done"}
          </button>
        </div>

        {can("bookings.view") && bookings.isSuccess && (
          <div className="flex items-center gap-2 border-t border-border px-3 py-2">
            <CalendarCheck className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
            {booking ? (
              <Link
                to="/admin/bookings"
                search={{ open: booking.id }}
                className="flex min-h-10 min-w-0 flex-1 items-center gap-1 rounded-lg px-2 text-sm hover:bg-accent"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {booking.tour_title ?? "Booking"}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[
                      booking.travel_date &&
                        new Date(`${booking.travel_date}T12:00`).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }),
                      booking.travel_time?.slice(0, 5),
                      `${booking.guests} ${booking.guests === 1 ? "guest" : "guests"}`,
                      words(booking.status),
                      words(booking.payment_status),
                      bookings.data.length > 1 && `+${bookings.data.length - 1} more`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <ChevronRight className="ml-auto h-4 w-4 shrink-0" />
              </Link>
            ) : (
              <span className="flex-1 pl-2 text-sm text-muted-foreground">No booking yet</span>
            )}
            {can("bookings.edit") && !chat.noReply && (
              <BookingCreateDialog
                quiet
                prefill={{
                  customer_name: chat.name === chat.address ? "" : chat.name,
                  source: chat.channel,
                  ...(wa ? { phone: chat.address } : { email: chat.address }),
                }}
              />
            )}
          </div>
        )}
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-muted/40 p-4">
        {thread.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {thread.isError && <p className="text-sm text-destructive">{thread.error.message}</p>}
        {messages.map((m, i) => (
          <Bubble
            key={m.id}
            m={m}
            wa={wa}
            subject={m.subject && m.subject !== messages[i - 1]?.subject ? m.subject : null}
          />
        ))}
      </div>

      <form
        className={`border-t border-border p-3 ${mode === "note" ? "bg-[#fff8e1]" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !reply.isPending) reply.mutate();
        }}
      >
        <div className="mb-2 flex gap-1" role="group" aria-label="What to write">
          {(["reply", "note"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={mode === k}
              disabled={reply.isPending || preparing}
              onClick={() => setMode(k)}
              className={`min-h-9 rounded-lg px-3 text-sm ${
                mode === k ? "bg-accent font-semibold" : "text-muted-foreground hover:bg-accent"
              }`}
            >
              {k === "reply" ? "Reply" : "Team note"}
            </button>
          ))}
        </div>

        {mode === "reply" && blocked ? (
          <div className="flex flex-wrap items-center gap-3 py-1 text-sm">
            <p className="min-w-0 flex-1 basis-60">{blocked}</p>
            {!chat.noReply && (
              <a
                className={ghost}
                target="_blank"
                rel="noreferrer"
                href={
                  wa
                    ? `https://wa.me/${chat.address.replace(/\D/g, "")}`
                    : `mailto:${encodeURIComponent(chat.address)}`
                }
              >
                {wa ? "Open WhatsApp" : "Write an email"}
              </a>
            )}
          </div>
        ) : (
          <>
            <label>
              <span className="sr-only">{mode === "note" ? "Your note" : "Your reply"}</span>
              <textarea
                ref={box}
                value={text}
                readOnly={reply.isPending}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                    e.currentTarget.form?.requestSubmit();
                }}
                rows={2}
                maxLength={4000}
                placeholder={
                  mode === "note"
                    ? "Only your team can see this"
                    : wa
                      ? "Reply on WhatsApp"
                      : "Reply by email"
                }
                className="block max-h-60 min-h-16 w-full resize-y rounded-lg border border-border p-3 text-sm"
              />
            </label>
            {mode === "reply" && file && (
              <div className="mt-2">
                <PickedFile file={file} onRemove={() => setFile(null)} />
              </div>
            )}
            <div className="mt-2 flex items-center gap-1">
              {mode === "reply" && (
                <>
                  <AttachButton
                    onBusy={setPreparing}
                    onPick={(f) => {
                      setFile(f);
                      box.current?.focus();
                    }}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className={`${iconButton} sm:flex sm:w-auto sm:gap-2 sm:px-3 sm:text-sm`}
                    >
                      <MessageSquareText className="h-4 w-4" />
                      <span className="max-sm:sr-only">Ready messages</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="max-h-80 w-72 overflow-y-auto"
                      onCloseAutoFocus={(e) => {
                        e.preventDefault();
                        box.current?.focus();
                      }}
                    >
                      {replies.map((r) => (
                        <DropdownMenuItem
                          key={r.label}
                          className="block py-2"
                          onSelect={() =>
                            setText((t) => (t.trim() ? `${t.trim()}\n\n${r.text}` : r.text))
                          }
                        >
                          <span className="block font-medium">{r.label}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {r.text}
                          </span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
              <button
                type="submit"
                disabled={!ready || reply.isPending}
                className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {mode === "note" ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                {mode === "note"
                  ? reply.isPending
                    ? "Saving…"
                    : "Save note"
                  : reply.isPending
                    ? "Sending…"
                    : "Send"}
              </button>
            </div>
          </>
        )}
      </form>
    </section>
  );
}

function Bubble({ m, wa, subject }: { m: InboxMessage; wa: boolean; subject: string | null }) {
  const who = m.by ?? (m.note ? "Team" : wa ? "Team" : "Sent from Gmail");
  return (
    <div className={`flex min-w-0 flex-col ${m.fromGuest ? "items-start" : "items-end"}`}>
      <div
        className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm sm:max-w-[75%] ${
          m.note
            ? "border border-[#ead9a0] bg-[#fff8e1]"
            : m.fromGuest
              ? "border border-border bg-card"
              : "bg-[var(--admin-nav)] text-white"
        }`}
      >
        {m.note && <p className="mb-1 text-xs font-semibold">Team note</p>}
        {subject && <p className="mb-1 font-semibold">{subject}</p>}
        {(m.text || !m.attachments.length) && (
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {m.text ? <LinkedText text={m.text} /> : "No text"}
          </p>
        )}
        {m.attachments.map((name, i) => (
          <FileRow key={i} messageId={m.id} index={i} name={name} canOpen={m.canOpen} />
        ))}
        {m.partial && (
          <p className="mt-2 text-xs">This is a large email. Open Gmail to see all of it.</p>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {fullTime(m.at)}
        {!m.fromGuest && ` · ${who}`}
      </p>
      {m.failed && (
        <p className="text-xs font-medium text-destructive">Not delivered: {m.failed}</p>
      )}
    </div>
  );
}

function FileRow({
  messageId,
  index,
  name,
  canOpen,
}: {
  messageId: string;
  index: number;
  name: string;
  canOpen: boolean;
}) {
  const get = useServerFn(openInboxFile);
  const [picture, setPicture] = useState<string | null>(null);
  const open = useMutation({
    mutationFn: () => get({ data: { id: messageId, index } }),
    onSuccess: (f) => {
      if (isPicture(f.type)) {
        setPicture(`data:${f.type.split(";")[0]};base64,${f.data}`);
        return;
      }
      // Guests can send anything, so other files are saved, never opened in this page.
      const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onError: (e: Error) => toast.error(e.message, nearTop),
  });

  if (picture)
    return (
      <img src={picture} alt={name} className="mt-2 max-h-96 max-w-full rounded-lg first:mt-0" />
    );
  const row =
    "mt-2 flex max-w-full first:mt-0 items-center gap-2 rounded-lg border border-current/25 px-3 text-sm";
  if (!canOpen)
    return (
      <p className={`${row} py-2`}>
        <Paperclip className="h-4 w-4 shrink-0" /> <span className="truncate">{name}</span>
      </p>
    );
  return (
    <button
      type="button"
      onClick={() => open.mutate()}
      disabled={open.isPending}
      className={`${row} min-h-10 font-medium hover:underline`}
    >
      {open.isPending ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
      ) : (
        <Paperclip className="h-4 w-4 shrink-0" />
      )}
      <span className="truncate">{name}</span>
    </button>
  );
}
