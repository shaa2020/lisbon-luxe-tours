import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Inbox,
  Mail,
  MailOpen,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings2,
} from "lucide-react";
import { AdminPageHeader, AdminShell } from "@/components/admin/AdminShell";
import { InboxConnections } from "@/components/admin/InboxConnections";
import { useAuth } from "@/lib/auth";
import {
  inboxConnections,
  listInbox,
  readInboxChat,
  sendInboxReply,
  setInboxStatus,
  syncInbox,
  type InboxChat,
} from "@/lib/inbox.functions";

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({ meta: [{ title: "Inbox · Admin" }] }),
  component: () => (
    <AdminShell requires="messages.view">
      <InboxPage />
    </AdminShell>
  ),
});

const FILTERS = [
  { id: "all", label: "All" },
  { id: "new", label: "Unread" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "done", label: "Done" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

const ghost =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-50";

function shortTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
const fullTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

function ChannelIcon({ channel }: { channel: InboxChat["channel"] }) {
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

function InboxPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const getConnections = useServerFn(inboxConnections);
  const getList = useServerFn(listInbox);
  const sync = useServerFn(syncInbox);
  const setStatus = useServerFn(setInboxStatus);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);

  const connections = useQuery({
    queryKey: ["inbox-connections"],
    queryFn: () => getConnections({}),
  });
  const chats = useQuery({
    queryKey: ["inbox"],
    queryFn: () => getList({}),
    refetchInterval: 30_000,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["inbox"] });
    qc.invalidateQueries({ queryKey: ["inbox-chat"] });
    qc.invalidateQueries({ queryKey: ["admin-badges"] });
  };

  // Gmail is only read while this page is open and visible.
  const gmail = connections.data?.gmail;
  const mail = useQuery({
    queryKey: ["inbox-sync", gmail],
    queryFn: async () => {
      const r = await sync({ data: { force: false } });
      if (r.added) refresh();
      return r;
    },
    enabled: Boolean(gmail),
    refetchInterval: 120_000,
    retry: false,
  });
  const syncNow = useMutation({
    mutationFn: () => sync({ data: { force: true } }),
    onSuccess: (r) => {
      refresh();
      qc.setQueryData(["inbox-sync", gmail], r);
      if (!r.error) toast.success(r.added ? `${r.added} new` : "No new emails");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const status = useMutation({
    mutationFn: (v: { id: string; status: InboxChat["status"] }) => setStatus({ data: v }),
    onMutate: (v) => {
      qc.setQueryData<InboxChat[]>(["inbox"], (old) =>
        old?.map((c) => (c.id === v.id ? { ...c, status: v.status } : c)),
      );
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: refresh,
  });

  const all = chats.data ?? [];
  const q = search.trim().toLowerCase();
  const shown = all.filter((c) => {
    if (q && !`${c.name} ${c.address} ${c.preview}`.toLowerCase().includes(q)) return false;
    if (filter === "done") return c.status === "done";
    if (c.status === "done" && !q) return false;
    return filter === "all" || c.status === filter || c.channel === filter;
  });
  const chat = all.find((c) => c.id === openId) ?? null;
  const unread = all.filter((c) => c.status === "new").length;

  const open = (c: InboxChat) => {
    setOpenId(c.id);
    if (c.status === "new") status.mutate({ id: c.id, status: "open" });
  };

  if (setup)
    return (
      <InboxConnections
        gmail={gmail ?? null}
        whatsapp={connections.data?.whatsapp ?? null}
        onClose={() => {
          setSetup(false);
          qc.invalidateQueries({ queryKey: ["inbox-connections"] });
          refresh();
        }}
      />
    );

  const nothingConnected =
    connections.isSuccess && !gmail && !connections.data.whatsapp && all.length === 0;

  return (
    <>
      <div className={chat ? "max-lg:hidden" : ""}>
        <AdminPageHeader
          title="Inbox"
          description="WhatsApp and Gmail messages from your guests, shared with your team."
          actions={
            <>
              {gmail && (
                <button
                  className={ghost}
                  disabled={syncNow.isPending}
                  onClick={() => syncNow.mutate()}
                >
                  <RefreshCw className={`h-4 w-4 ${syncNow.isPending ? "animate-spin" : ""}`} />
                  {syncNow.isPending ? "Checking…" : "Check email"}
                </button>
              )}
              {can("settings.manage") && (
                <button className={ghost} onClick={() => setSetup(true)}>
                  <Settings2 className="h-4 w-4" /> Connections
                </button>
              )}
            </>
          }
        />
        {mail.data?.error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-destructive/40 bg-card p-3 text-sm"
          >
            <strong>Gmail could not be checked.</strong> {mail.data.error}
          </p>
        )}
      </div>

      {nothingConnected ? (
        <div className="rounded-xl border border-border bg-card px-6 py-14 text-center">
          <Inbox className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-lg">Connect your messages</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Read and answer guests from one place. Start with Gmail: it is free and takes about five
            minutes.
          </p>
          {can("settings.manage") ? (
            <button
              onClick={() => setSetup(true)}
              className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Connect Gmail or WhatsApp
            </button>
          ) : (
            <p className="mt-4 text-sm">Ask the owner of this account to connect them.</p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card lg:grid lg:h-[calc(100dvh-220px)] lg:min-h-[480px] lg:grid-cols-[340px_minmax(0,1fr)]">
          <section
            aria-label="Conversations"
            className={`flex min-h-0 flex-col lg:border-r lg:border-border ${chat ? "max-lg:hidden" : ""}`}
          >
            <div className="space-y-3 border-b border-border p-3">
              <label className="relative block">
                <span className="sr-only">Search conversations</span>
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email or phone"
                  className="h-10 w-full rounded-lg border border-border pl-9 pr-3 text-sm"
                />
              </label>
              <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Show">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    aria-pressed={filter === f.id}
                    onClick={() => setFilter(f.id)}
                    className={`min-h-9 shrink-0 rounded-lg px-2.5 text-sm ${
                      filter === f.id
                        ? "bg-[var(--admin-nav)] font-semibold text-white"
                        : "text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    {f.label}
                    {f.id === "new" && unread > 0 && ` ${unread}`}
                  </button>
                ))}
              </div>
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
              {chats.isLoading && <li className="p-5 text-sm text-muted-foreground">Loading…</li>}
              {chats.isError && (
                <li className="p-5 text-sm text-destructive">{chats.error.message}</li>
              )}
              {chats.isSuccess && shown.length === 0 && (
                <li className="p-8 text-center text-sm text-muted-foreground">
                  {mail.isFetching ? "Checking your email…" : "No conversations here."}
                </li>
              )}
              {shown.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => open(c)}
                    aria-current={c.id === openId ? "true" : undefined}
                    className={`flex w-full items-start gap-3 px-3 py-3 text-left ${
                      c.id === openId ? "bg-accent" : "hover:bg-accent/60"
                    }`}
                  >
                    <ChannelIcon channel={c.channel} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span
                          className={`truncate text-sm ${c.status === "new" ? "font-semibold" : "font-medium"}`}
                        >
                          {c.name}
                        </span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {shortTime(c.at)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span
                          className={`truncate text-sm ${
                            c.status === "new" ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {c.lastFromUs && "You: "}
                          {c.preview || "No text"}
                        </span>
                        {c.status === "new" && (
                          <span className="ml-auto h-2.5 w-2.5 shrink-0 rounded-full bg-destructive">
                            <span className="sr-only">Unread</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {chat ? (
            <Conversation
              key={chat.id}
              chat={chat}
              connected={Boolean(chat.channel === "email" ? gmail : connections.data?.whatsapp)}
              onBack={() => setOpenId(null)}
              onStatus={(s) => {
                status.mutate({ id: chat.id, status: s });
                if (s !== "open") setOpenId(null);
              }}
              onSent={refresh}
            />
          ) : (
            <div className="hidden place-items-center p-8 text-sm text-muted-foreground lg:grid">
              Choose a conversation to read it.
            </div>
          )}
        </div>
      )}
    </>
  );
}

const draftKey = (id: string) => `tt24-inbox-draft:${id}`;

function Conversation({
  chat,
  connected,
  onBack,
  onStatus,
  onSent,
}: {
  chat: InboxChat;
  connected: boolean;
  onBack: () => void;
  onStatus: (s: InboxChat["status"]) => void;
  onSent: () => void;
}) {
  const qc = useQueryClient();
  const read = useServerFn(readInboxChat);
  const send = useServerFn(sendInboxReply);
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey(chat.id)) ?? "");

  const thread = useQuery({
    queryKey: ["inbox-chat", chat.id],
    queryFn: () => read({ data: { id: chat.id } }),
    refetchInterval: 20_000,
  });
  const messages = thread.data?.messages ?? [];
  const lastId = messages.at(-1)?.id ?? null;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lastId]);
  useEffect(() => {
    if (text) sessionStorage.setItem(draftKey(chat.id), text);
    else sessionStorage.removeItem(draftKey(chat.id));
  }, [text, chat.id]);

  const reply = useMutation({
    mutationFn: () => send({ data: { id: chat.id, text, lastSeenId: lastId } }),
    onSuccess: (r) => {
      setText("");
      if (r.saved) toast.success("Sent");
      else toast.warning("Sent, but it could not be saved here. Do not send it again.");
      onSent();
    },
    onError: (e: Error) => {
      toast.error(e.message);
      qc.invalidateQueries({ queryKey: ["inbox-chat", chat.id] });
    },
  });

  const wa = chat.channel === "whatsapp";
  const until = thread.data?.replyUntil;
  const closed = wa && thread.isSuccess && (!until || Date.parse(until) < Date.now());
  const outside = wa
    ? `https://wa.me/${chat.address.replace(/\D/g, "")}`
    : `mailto:${encodeURIComponent(chat.address)}`;

  return (
    <section
      aria-label={`Conversation with ${chat.name}`}
      className="flex min-h-0 flex-col max-lg:h-[calc(100dvh-190px)]"
    >
      <header className="flex items-center gap-2 border-b border-border p-3">
        <button
          onClick={onBack}
          aria-label="Back to conversations"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-accent lg:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="max-sm:hidden">
          <ChannelIcon channel={chat.channel} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base">{chat.name}</h2>
          <p className="truncate text-xs text-muted-foreground">{chat.address}</p>
        </div>
        <button
          onClick={() => onStatus("new")}
          aria-label="Mark as unread"
          title="Mark as unread"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-accent"
        >
          <MailOpen className="h-4 w-4" />
        </button>
        <button
          className={ghost}
          onClick={() => onStatus(chat.status === "done" ? "open" : "done")}
        >
          <Check className="h-4 w-4" /> {chat.status === "done" ? "Reopen" : "Done"}
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-muted/40 p-4">
        {thread.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {thread.isError && <p className="text-sm text-destructive">{thread.error.message}</p>}
        {messages.map((m, i) => {
          const subject = m.subject && m.subject !== messages[i - 1]?.subject ? m.subject : null;
          return (
            <div key={m.id} className={`flex ${m.fromGuest ? "" : "justify-end"}`}>
              <div className="min-w-0 max-w-[88%] sm:max-w-[75%]">
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-sm ${
                    m.fromGuest
                      ? "border border-border bg-card"
                      : "bg-[var(--admin-nav)] text-white"
                  }`}
                >
                  {subject && <p className="mb-1 font-semibold">{subject}</p>}
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {m.text || "No text"}
                  </p>
                  {m.attachments.map((a) => (
                    <p key={a} className="mt-2 flex items-center gap-1.5 text-xs">
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{a}</span> (open in Gmail)
                    </p>
                  ))}
                </div>
                <p
                  className={`mt-1 text-xs text-muted-foreground ${m.fromGuest ? "" : "text-right"}`}
                >
                  {fullTime(m.at)}
                  {!m.fromGuest && ` · ${m.by ?? (wa ? "Team" : "Sent from Gmail")}`}
                </p>
                {m.failed && (
                  <p className="text-right text-xs font-medium text-destructive">
                    Not delivered: {m.failed}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!connected || closed ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border p-4 text-sm">
          <p className="min-w-0 flex-1 basis-60">
            {!connected
              ? `${wa ? "WhatsApp" : "Gmail"} is not connected, so you can't reply here.`
              : "The guest's last message is more than 24 hours old. WhatsApp only allows a reply from its own app."}
          </p>
          <a className={ghost} href={outside} target="_blank" rel="noreferrer">
            {wa ? "Open WhatsApp" : "Write an email"}
          </a>
        </div>
      ) : (
        <form
          className="flex items-end gap-2 border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() && !reply.isPending) reply.mutate();
          }}
        >
          <label className="flex-1">
            <span className="sr-only">Your reply</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                  e.currentTarget.form?.requestSubmit();
              }}
              rows={3}
              maxLength={4000}
              placeholder={wa ? "Reply on WhatsApp" : "Reply by email"}
              className="block max-h-60 min-h-20 w-full resize-y rounded-lg border border-border p-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={!text.trim() || reply.isPending || !thread.isSuccess}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {reply.isPending ? "Sending…" : "Send"}
          </button>
        </form>
      )}
    </section>
  );
}
