import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronRight,
  Loader2,
  MailOpen,
  MoreVertical,
  NotebookPen,
  EyeOff,
  FolderInput,
  Forward,
  MessageSquareText,
  Paperclip,
  Reply,
  Send,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { BookingCreateDialog } from "@/components/admin/BookingCreateDialog";
import { useGuestTemplates } from "@/components/admin/GuestMessages";
import {
  AttachButton,
  ChannelIcon,
  LinkedText,
  clock,
  dayName,
  PickedFile,
  nearTop,
  ghost,
  iconButton,
} from "@/components/admin/inbox-ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addInboxNote,
  assignInboxChat,
  inboxGuestBookings,
  inboxTeam,
  moveInboxChat,
  openInboxFile,
  readInboxChat,
  sendInboxReply,
  type InboxChat,
  type InboxMessage,
} from "@/lib/inbox.functions";
import { isPicture, type InboxFile } from "@/lib/inbox/files";
import { quickReplies } from "@/lib/inbox/quick-replies";

const draftKey = (id: string) => `tt24-inbox-draft:${id}`;
const plainSubject = (s: string | null) => (s ?? "").replace(/^((re|fwd?|fw)\s*:\s*)+/i, "").trim();
const GROUP_NAMES = {
  guests: "Guests",
  companies: "Companies",
  travel: "Travel sites",
  other: "Automatic",
  hidden: "Hidden senders",
} as const;
const words = (s: string | null) => (s ?? "").replaceAll("_", " ");

export function InboxChatView({
  chat,
  connected,
  onBack,
  onStatus,
  onChanged,
  onForward,
}: {
  chat: InboxChat;
  connected: boolean;
  onBack: () => void;
  onStatus: (s: InboxChat["status"]) => void;
  onChanged: () => void;
  onForward: (mail: { subject: string; text: string }) => void;
}) {
  const qc = useQueryClient();
  const { user, can } = useAuth();
  const read = useServerFn(readInboxChat);
  const send = useServerFn(sendInboxReply);
  const saveNote = useServerFn(addInboxNote);
  const assign = useServerFn(assignInboxChat);
  const moveTo = useServerFn(moveInboxChat);
  const getBookings = useServerFn(inboxGuestBookings);
  const getTeam = useServerFn(inboxTeam);
  const team = useQuery({
    queryKey: ["inbox-team"],
    queryFn: () => getTeam({}),
    staleTime: 10 * 60_000,
  });
  const [toAll, setToAll] = useState(false);
  const { data: templates = [] } = useGuestTemplates();

  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [file, setFile] = useState<InboxFile | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [mode, setMode] = useState<"reply" | "note">("reply");
  // Separate texts: a private note must never end up in a reply.
  const [draft, setDraft] = useState(() => sessionStorage.getItem(draftKey(chat.id)) ?? "");
  const [note, setNote] = useState("");
  // The writing area opens only when needed, so the message has the screen.
  const [writing, setWriting] = useState(() => Boolean(draft));
  const screen = useKeyboardSpace();
  const text = mode === "note" ? note : draft;
  const setText = mode === "note" ? setNote : setDraft;

  const [limit, setLimit] = useState(100);
  const thread = useQuery({
    queryKey: ["inbox-chat", chat.id, limit],
    queryFn: () => read({ data: { id: chat.id, limit } }),
    placeholderData: keepPreviousData,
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

  // Emails are read from their first line; chats from their last message.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const last = el.querySelector<HTMLElement>("[data-last]");
    const top = chat.channel === "email" && last ? last.offsetTop - 12 : el.scrollHeight;
    el.scrollTo({ top: Math.max(0, top) });
  }, [lastId, chat.channel]);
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
      const r = await send({ data: { id: chat.id, text, file: file as never, lastSeenId, toAll } });
      return r.saved ? "Sent" : null;
    },
    onSuccess: (done) => {
      if (done === "Note saved") setNote("");
      else {
        setDraft("");
        setFile(null);
        setToAll(false);
      }
      if (done) toast.success(done, nearTop);
      else toast.warning("Sent, but it could not be saved here. Do not send it again.", nearTop);
      setWriting(false);
      reload();
    },
    onError: (e: Error) => {
      toast.error(e.message, nearTop);
      reload();
    },
  });
  const mine = Boolean(user?.email && chat.assignee === user.email);
  const take = useMutation({
    mutationFn: (email: string | null) => assign({ data: { id: chat.id, email } }),
    onSuccess: (_, email) => {
      const who = team.data?.find((t) => t.email === email);
      if (who && email !== user?.email) toast.success(`${who.name} is handling this now`, nearTop);
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message, nearTop),
  });

  const move = useMutation({
    mutationFn: (group: InboxChat["group"]) => moveTo({ data: { id: chat.id, group } }),
    onSuccess: (_, group) => {
      toast.success(`Moved to ${GROUP_NAMES[group]}`, nearTop);
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message, nearTop),
  });
  const write = (k: "reply" | "note") => {
    setMode(k);
    setWriting(true);
    requestAnimationFrame(() => box.current?.focus());
  };

  const applyDraft = (t: string) => {
    setDraft(t);
    write("reply");
  };

  const wa = chat.channel === "whatsapp";
  const mails = messages.filter((m) => !m.note);
  const lastMail = mails.filter((m) => m.fromGuest).at(-1) ?? mails.at(-1);
  const others = (!wa && messages.filter((m) => m.fromGuest).at(-1)?.cc) || [];
  const forward = () => {
    if (!lastMail) return;
    const files = lastMail.attachments.length
      ? `\nFiles not included: ${lastMail.attachments.join(", ")}`
      : "";
    onForward({
      subject: `Fwd: ${plainSubject(lastMail.subject)}`.trim().slice(0, 200),
      text: `\n\n---------- Forwarded message ----------\nFrom: ${
        lastMail.fromGuest ? `${chat.name} (${chat.address})` : "TukTuk24"
      }\nDate: ${dayName(lastMail.at)}, ${clock(lastMail.at)}${files}\n\n${lastMail.text.slice(0, 15_000)}`,
    });
  };
  const until = thread.data?.replyUntil;
  const closed = wa && thread.isSuccess && (!until || Date.parse(until) < Date.now());
  const blocked = !connected
    ? `${wa ? "WhatsApp" : "Gmail"} is not connected, so you can't reply here.`
    : chat.noReply
      ? chat.group === "travel"
        ? "Replies to this address are not read. Answer on the travel site."
        : "Replies to this address are not read."
      : closed
        ? "The guest's last message is more than 24 hours old, so WhatsApp only allows a reply from its own app."
        : null;
  const replies = quickReplies(templates, chat.name, booking);
  const ready =
    mode === "note" ? text.trim() : (text.trim() || file) && !preparing && thread.isSuccess;

  const newBooking = can("bookings.edit") && !chat.noReply && (
    <BookingCreateDialog
      quiet
      prefill={{
        customer_name: chat.name === chat.address ? "" : chat.name,
        source: chat.channel,
        ...(wa ? { phone: chat.address } : { email: chat.address }),
      }}
    />
  );

  return (
    <section
      aria-label={`Conversation with ${chat.name}`}
      style={screen}
      className="flex min-h-0 min-w-0 flex-col bg-card max-lg:fixed max-lg:inset-0 max-lg:z-40"
    >
      <header
        className={`border-b border-border pt-[env(safe-area-inset-top)] ${
          // A phone held sideways has no room for this and the reply.
          writing ? "max-lg:[@media(max-height:480px)]:hidden" : ""
        }`}
      >
        <div className="flex items-center gap-1 px-2 py-2 sm:gap-2 sm:px-3">
          <button
            onClick={onBack}
            aria-label="Back to conversations"
            className={`${iconButton} lg:hidden`}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="max-lg:hidden">
            <ChannelIcon channel={chat.channel} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base">{chat.name}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {mine
                ? "You are handling this"
                : chat.assignee
                  ? `${chat.assignee.split("@")[0]} is handling this`
                  : chat.name === chat.address
                    ? wa
                      ? "WhatsApp"
                      : "Email"
                    : chat.address}
            </p>
          </div>
          <button
            className={ghost}
            onClick={() => onStatus(chat.status === "done" ? "open" : "done")}
          >
            <Check className="h-4 w-4" /> {chat.status === "done" ? "Reopen" : "Done"}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger className={iconButton} aria-label="More">
              <MoreVertical className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-[70dvh] w-64 overflow-y-auto">
              <DropdownMenuItem
                className="min-h-11"
                onSelect={() => take.mutate(mine ? null : (user?.email ?? null))}
              >
                {mine ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {mine ? "Stop handling this" : "I'm handling this"}
              </DropdownMenuItem>
              {team.data
                ?.filter((t) => t.email !== user?.email && t.email !== chat.assignee)
                .map((t) => (
                  <DropdownMenuItem
                    key={t.email}
                    className="min-h-11"
                    onSelect={() => take.mutate(t.email)}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span className="truncate">Give to {t.name}</span>
                  </DropdownMenuItem>
                ))}
              <DropdownMenuSeparator />
              {!wa && lastMail && connected && (
                <DropdownMenuItem className="min-h-11" onSelect={forward}>
                  <Forward className="h-4 w-4" /> Forward
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="min-h-11" onSelect={() => onStatus("new")}>
                <MailOpen className="h-4 w-4" /> Mark as unread
              </DropdownMenuItem>
              {!wa && <DropdownMenuSeparator />}
              {!wa &&
                (["guests", "companies", "travel", "other"] as const)
                  .filter((g) => g !== chat.group && (g !== "other" || can("settings.manage")))
                  .map((g) => (
                    <DropdownMenuItem key={g} className="min-h-11" onSelect={() => move.mutate(g)}>
                      <FolderInput className="h-4 w-4" /> Move to {GROUP_NAMES[g]}
                    </DropdownMenuItem>
                  ))}
              {!wa && chat.group !== "hidden" && (
                <DropdownMenuItem
                  className="min-h-11 text-destructive"
                  onSelect={() => {
                    if (confirm(`Hide emails from ${chat.address}? You can undo this later.`))
                      move.mutate("hidden", { onSuccess: onBack });
                  }}
                >
                  <EyeOff className="h-4 w-4" /> Hide this sender
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {booking && (
          <div className="flex items-center gap-2 border-t border-border px-3 py-1.5">
            <CalendarCheck className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" />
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
                    (bookings.data?.length ?? 0) > 1 && `+${bookings.data!.length - 1} more`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <ChevronRight className="ml-auto h-4 w-4 shrink-0" />
            </Link>
          </div>
        )}
      </header>

      <div
        ref={list}
        className={`relative min-h-0 flex-1 overflow-y-auto overscroll-contain ${wa ? "bg-muted/40 p-4" : ""}`}
      >
        {thread.isLoading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
        {thread.isError && <p className="p-4 text-sm text-destructive">{thread.error.message}</p>}
        {thread.data?.more && (
          <button
            type="button"
            className={`${ghost} mx-auto my-3`}
            disabled={thread.isFetching}
            onClick={() => setLimit(Math.min(limit + 300, 1000))}
          >
            {thread.isFetching ? "Loading…" : "Show earlier messages"}
          </button>
        )}
        {messages.map((m, i) => {
          const before = messages[i - 1];
          const last = i === messages.length - 1;
          if (!wa) {
            const subject = plainSubject(m.subject);
            const titled = messages.slice(0, i).filter((x) => x.subject);
            const earlier = plainSubject(titled.at(-1)?.subject ?? null);
            return (
              <Email
                key={m.id}
                m={m}
                last={last}
                from={m.fromGuest ? chat.name : (m.by ?? "You, from Gmail")}
                subject={subject && subject !== earlier ? subject : null}
                onUse={applyDraft}
              />
            );
          }
          return (
            <div key={m.id} data-last={last || undefined}>
              {dayName(m.at) !== (before && dayName(before.at)) && (
                <p className="my-4 text-center text-xs font-medium text-muted-foreground">
                  {dayName(m.at)}
                </p>
              )}
              <Bubble m={m} onUse={applyDraft} />
            </div>
          );
        })}
      </div>

      {!writing && (
        <div className="flex items-center gap-2 border-t border-border px-3 py-2 pb-[calc(env(safe-area-inset-bottom)+8px)]">
          {blocked ? (
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              {blocked}
              {!chat.noReply && wa && (
                <>
                  {" "}
                  <a
                    className="font-medium text-foreground underline underline-offset-2"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://wa.me/${chat.address.replace(/\D/g, "")}`}
                  >
                    Open WhatsApp
                  </a>
                </>
              )}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => write("reply")}
              className="inline-flex min-h-11 flex-1 items-center justify-center lg:mr-auto lg:max-w-44 gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <Reply className="h-4 w-4" /> Reply
            </button>
          )}
          <button
            type="button"
            onClick={() => write("note")}
            aria-label="Write a team note"
            title="Write a team note"
            className={`${iconButton} border border-border`}
          >
            <NotebookPen className="h-4 w-4" />
          </button>
          {newBooking}
        </div>
      )}

      <form
        className={`border-t border-border p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:pb-3 ${
          mode === "note" ? "bg-[#fff8e1]" : ""
        } ${writing ? "" : "hidden"}`}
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
          <button
            type="button"
            onClick={() => setWriting(false)}
            aria-label="Close the writing area"
            className={`${iconButton} ml-auto h-9 w-9`}
          >
            <X className="h-4 w-4" />
          </button>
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
                rows={3}
                maxLength={4000}
                placeholder={
                  mode === "note"
                    ? "Only your team can see this"
                    : wa
                      ? "Reply on WhatsApp"
                      : "Reply by email"
                }
                className="block max-h-60 min-h-16 w-full [@media(max-height:480px)]:h-16 resize-y rounded-lg border border-border p-3 text-base lg:text-sm"
              />
            </label>
            {mode === "reply" && file && (
              <div className="mt-2">
                <PickedFile file={file} onRemove={() => setFile(null)} />
              </div>
            )}
            {mode === "reply" && others.length > 0 && (
              <label className="mt-2 flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={toAll}
                  onChange={(e) => setToAll(e.target.checked)}
                  className="h-4 w-4 shrink-0"
                />
                <span className="min-w-0 truncate" title={others.join(", ")}>
                  Also send to {others.join(", ")}
                </span>
              </label>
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

/** Keeps the open chat above the phone's keyboard. */
function useKeyboardSpace() {
  const [space, setSpace] = useState<{ top?: number; height?: number }>({});
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const update = () =>
      setSpace(
        window.innerWidth < 1024 && window.innerHeight - v.height > 120 && v.scale < 1.05
          ? { top: v.offsetTop, height: v.height }
          : {},
      );
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    return () => {
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
    };
  }, []);
  return space;
}

/** One email, full width like in a mail app. Older ones are closed until tapped. */
function Email({
  m,
  last,
  from,
  subject,
  onUse,
}: {
  m: InboxMessage;
  last: boolean;
  from: string;
  subject: string | null;
  onUse: (text: string) => void;
}) {
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? (last || m.note);
  return (
    <article
      data-last={last || undefined}
      className={`border-b border-border last:border-b-0 ${m.note ? "bg-[#fff8e1]" : ""}`}
    >
      {subject && (
        <h3 className="px-4 pt-4 text-lg font-semibold leading-snug sm:px-6 [overflow-wrap:anywhere]">
          {subject}
        </h3>
      )}
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setOpen(!shown)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left sm:px-6"
      >
        <span
          aria-hidden
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
            m.fromGuest ? "bg-muted" : "bg-[var(--admin-nav)] text-white"
          }`}
        >
          {from.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">
            {m.draft
              ? "Answer ready, not sent"
              : m.note
                ? `Team note · ${m.by?.split("@")[0] ?? "Team"}`
                : from}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {shown ? `${dayName(m.at)}, ${clock(m.at)}` : m.text || m.attachments[0]}
          </span>
        </span>
        {!shown && (
          <span className="shrink-0 text-xs text-muted-foreground">
            {dayName(m.at) === "Today"
              ? clock(m.at)
              : new Date(m.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </span>
        )}
      </button>
      {shown && (
        <div className="px-4 pb-6 text-base leading-relaxed sm:px-6">
          <div className="max-w-[70ch]">
            {m.cc.length > 0 && (
              <p className="mb-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                Also sent to {m.cc.join(", ")}
              </p>
            )}
            <Content m={m} />
            {m.draft && <UseDraft onUse={() => onUse(m.text)} />}
          </div>
        </div>
      )}
      {m.failed && (
        <p className="px-4 pb-4 text-xs font-medium text-destructive sm:px-6">
          Not delivered: {m.failed}
        </p>
      )}
    </article>
  );
}

function Content({ m }: { m: InboxMessage }) {
  return (
    <>
      {(m.text || !m.attachments.length) && (
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
          {m.text ? <LinkedText text={m.text} /> : "No text"}
        </p>
      )}
      {m.attachments.map((name, i) => (
        <FileRow key={i} messageId={m.id} index={i} name={name} canOpen={m.canOpen} />
      ))}
      {m.partial && (
        <p className="mt-2 text-sm text-muted-foreground">
          This is a large email. Open Gmail to see all of it.
        </p>
      )}
    </>
  );
}

function UseDraft({ onUse }: { onUse: () => void }) {
  return (
    <button type="button" className={`${ghost} mt-3 text-foreground`} onClick={onUse}>
      <Reply className="h-4 w-4" /> Use this reply
    </button>
  );
}

function Bubble({ m, onUse }: { m: InboxMessage; onUse: (text: string) => void }) {
  return (
    <div className={`mb-3 flex min-w-0 flex-col ${m.fromGuest ? "items-start" : "items-end"}`}>
      <div
        className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-[15px] leading-relaxed sm:max-w-[75%] ${
          m.note
            ? "border border-[#ead9a0] bg-[#fff8e1]"
            : m.fromGuest
              ? "border border-border bg-card"
              : "bg-[var(--admin-nav)] text-white"
        }`}
      >
        {m.note && (
          <p className="mb-1 text-xs font-semibold">
            {m.draft ? "Answer ready, not sent" : "Team note"}
          </p>
        )}
        <Content m={m} />
        {m.draft && <UseDraft onUse={() => onUse(m.text)} />}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {clock(m.at)}
        {!m.fromGuest && ` · ${m.by?.split("@")[0] ?? "Team"}`}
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
