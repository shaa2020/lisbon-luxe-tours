import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Inbox, PenLine, RefreshCw, Search, Settings2, Sparkles } from "lucide-react";
import { AdminPageHeader, AdminShell } from "@/components/admin/AdminShell";
import { InboxAssistant } from "@/components/admin/InboxAssistant";
import { InboxChatView } from "@/components/admin/InboxChatView";
import { InboxCompose } from "@/components/admin/InboxCompose";
import { InboxConnections } from "@/components/admin/InboxConnections";
import { ChannelIcon, clock, dayName, ghost } from "@/components/admin/inbox-ui";
import { useAuth } from "@/lib/auth";
import {
  importInboxHistory,
  inboxChat,
  inboxConnections,
  listInbox,
  searchInbox,
  setInboxStatus,
  syncInbox,
  type InboxChat,
  type InboxList,
} from "@/lib/inbox.functions";

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({ meta: [{ title: "Inbox · Admin" }] }),
  /** ?to=<email>&subject=<text> starts a new email, so other pages can link here. */
  validateSearch: (
    q: Record<string, unknown>,
  ): { to?: string; subject?: string; chat?: string } => ({
    ...(typeof q["chat"] === "string" ? { chat: q["chat"].slice(0, 60) } : {}),
    ...(typeof q.to === "string" && q.to ? { to: q.to } : {}),
    ...(typeof q.subject === "string" && q.subject ? { subject: q.subject } : {}),
  }),
  component: () => (
    <AdminShell requires="messages.view">
      <InboxPage />
    </AdminShell>
  ),
});

const GROUPS = [
  { id: "all", label: "All" },
  { id: "guests", label: "Guests" },
  { id: "companies", label: "Companies" },
  { id: "travel", label: "Travel sites" },
  { id: "other", label: "Automatic" },
] as const;
const FILTERS = [
  { id: "all", label: "Show all" },
  { id: "todo", label: "Not done" },
  { id: "new", label: "Unread" },
  { id: "mine", label: "Handled by me" },
  { id: "nobody", label: "Handled by nobody" },
  { id: "whatsapp", label: "WhatsApp only" },
  { id: "email", label: "Email only" },
  { id: "done", label: "Done" },
  { id: "hidden", label: "Hidden senders" },
] as const;
type Group = (typeof GROUPS)[number]["id"];
type Filter = (typeof FILTERS)[number]["id"];

function InboxPage() {
  const qc = useQueryClient();
  const { can, user } = useAuth();
  const link = Route.useSearch();
  const navigate = Route.useNavigate();
  const getConnections = useServerFn(inboxConnections);
  const getList = useServerFn(listInbox);
  const getChat = useServerFn(inboxChat);
  const bringOlder = useServerFn(importInboxHistory);
  const sync = useServerFn(syncInbox);
  const setStatus = useServerFn(setInboxStatus);
  const searchText = useServerFn(searchInbox);

  const [filter, setFilter] = useState<Filter>("all");
  const [group, setGroup] = useState<Group>("all");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(100);
  const [openId, setOpenId] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [assistant, setAssistant] = useState(false);
  // An alert was tapped: open that conversation.
  useEffect(() => {
    if (link.chat) setOpenId(link.chat);
  }, [link.chat]);
  const [composing, setComposing] = useState<{ to?: string; subject?: string; text?: string }>();
  const [found, setFound] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setFound(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const connections = useQuery({
    queryKey: ["inbox-connections"],
    queryFn: () => getConnections({}),
  });
  const chats = useQuery({
    queryKey: ["inbox", filter, group, limit],
    queryFn: () => getList({ data: { view: filter, group, limit } }),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
  // Stays open when it leaves the list, for example an unread email that is now read.
  const opened = useQuery({
    queryKey: ["inbox-one", openId],
    queryFn: () => getChat({ data: { id: openId! } }),
    enabled: Boolean(openId),
    refetchInterval: 30_000,
  });

  // Everything is searched on the server; the list holds only part of it.
  const inside = useQuery({
    queryKey: ["inbox-search", found],
    queryFn: () => searchText({ data: { q: found } }),
    enabled: found.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["inbox"] });
    qc.invalidateQueries({ queryKey: ["inbox-one"] });
    qc.invalidateQueries({ queryKey: ["inbox-search"] });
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
  // Older emails come in part by part, once, while someone has this page open.
  const history = useQuery({
    queryKey: ["inbox-history", gmail],
    queryFn: async () => {
      const h = await bringOlder({});
      if (h.read) {
        qc.invalidateQueries({ queryKey: ["inbox"] });
        qc.invalidateQueries({ queryKey: ["inbox-search"] });
      }
      return h;
    },
    enabled: Boolean(gmail),
    refetchInterval: (q) => (q.state.data?.done ? false : q.state.error ? 60_000 : 1_000),
    staleTime: Infinity,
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
      const change = (c: InboxChat) => (c.id === v.id ? { ...c, status: v.status } : c);
      qc.setQueriesData<InboxList>(
        { queryKey: ["inbox"] },
        (old) => old && { ...old, chats: old.chats.map(change) },
      );
      qc.setQueriesData<InboxChat[]>({ queryKey: ["inbox-search"] }, (old) => old?.map(change));
      qc.setQueriesData<InboxChat | null>({ queryKey: ["inbox-one"] }, (old) => old && change(old));
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: refresh,
  });

  useEffect(() => {
    if (link.to && gmail) setComposing({ to: link.to, subject: link.subject });
  }, [link.to, link.subject, gmail]);
  const stopComposing = () => {
    setComposing(undefined);
    if (link.to) navigate({ search: {}, replace: true });
  };

  const searching = search.trim().length >= 2;
  const shown = searching ? (inside.data ?? []) : (chats.data?.chats ?? []);
  const chat =
    shown.find((c) => c.id === openId) ?? (opened.data?.id === openId ? opened.data : null) ?? null;
  const unread = (g: Group) => chats.data?.unread[g] ?? 0;
  const show = (f: Filter, g: Group) => {
    setFilter(f);
    setGroup(g);
    setLimit(100);
    setSearch("");
  };

  const open = (c: InboxChat) => {
    setOpenId(c.id);
    if (c.status === "new") status.mutate({ id: c.id, status: "open" });
  };

  if (assistant) return <InboxAssistant onClose={() => setAssistant(false)} />;
  if (setup)
    return (
      <InboxConnections
        gmail={gmail ?? null}
        whatsapp={connections.data?.whatsapp ?? null}
        signature={connections.data?.signature ?? ""}
        onClose={() => {
          setSetup(false);
          qc.invalidateQueries({ queryKey: ["inbox-connections"] });
          refresh();
        }}
      />
    );

  const nothingConnected =
    connections.isSuccess &&
    !gmail &&
    !connections.data.whatsapp &&
    chats.isSuccess &&
    filter === "all" &&
    group === "all" &&
    chats.data.chats.length === 0;

  return (
    <>
      <div className={chat ? "max-lg:hidden" : ""}>
        <AdminPageHeader
          title="Inbox"
          actions={
            <>
              {gmail && (
                <button className={ghost} onClick={() => setComposing({})}>
                  <PenLine className="h-4 w-4" />
                  <span>
                    New<span className="max-[359px]:sr-only"> email</span>
                  </span>
                </button>
              )}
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
                <button className={ghost} onClick={() => setAssistant(true)}>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    AI<span className="max-sm:sr-only"> assistant</span>
                    {connections.data &&
                      { off: ": off", drafts: ": drafts", auto: ": on" }[
                        connections.data.assistant
                      ]}
                  </span>
                </button>
              )}
              {can("settings.manage") && (
                <button className={ghost} onClick={() => setSetup(true)}>
                  <Settings2 className="h-4 w-4" />{" "}
                  <span className="max-sm:sr-only">Connections</span>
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

      {composing && gmail && (
        <InboxCompose
          from={gmail}
          {...composing}
          onClose={stopComposing}
          onSent={(id) => {
            stopComposing();
            refresh();
            if (id) setOpenId(id);
          }}
        />
      )}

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
        <div className="overflow-hidden rounded-xl border border-border bg-card lg:grid lg:h-[calc(100dvh-176px)] lg:min-h-[400px] lg:grid-cols-[360px_minmax(0,1fr)]">
          <section
            aria-label="Conversations"
            className={`flex min-h-0 flex-col lg:border-r lg:border-border ${chat ? "max-lg:hidden" : ""}`}
          >
            <div className="border-b border-border">
              <div className="flex gap-2 p-3">
                <label className="relative block min-w-0 flex-1">
                  <span className="sr-only">Search conversations</span>
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search"
                    className="h-10 w-full rounded-lg border border-border pl-9 pr-3 text-sm"
                  />
                </label>
                <select
                  aria-label="Show"
                  value={filter}
                  onChange={(e) => show(e.target.value as Filter, group)}
                  className="h-10 w-28 shrink-0 rounded-lg border border-border bg-card px-2 text-sm sm:w-40"
                >
                  {FILTERS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex overflow-x-auto px-1.5" role="group" aria-label="Sort by sender">
                {GROUPS.filter((g) => g.id !== "other" || can("settings.manage")).map((g) => (
                  <button
                    key={g.id}
                    aria-pressed={group === g.id}
                    onClick={() => show(filter, g.id)}
                    className={`flex min-h-11 shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-sm ${
                      group === g.id
                        ? "border-foreground font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {g.id === "travel" ? (
                      <span>
                        Travel<span className="max-sm:sr-only"> sites</span>
                      </span>
                    ) : (
                      g.label
                    )}
                    {unread(g.id) > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-white">
                        {unread(g.id)}
                        <span className="sr-only"> unread</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {history.data && !history.data.done && (
                <li
                  role="status"
                  className="border-b border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground"
                >
                  Bringing in your older emails: {history.data.read.toLocaleString("en-GB")} of{" "}
                  {history.data.total.toLocaleString("en-GB")}. You can keep working.
                </li>
              )}
              {history.isError && (
                <li className="border-b border-border px-4 py-3 text-sm text-destructive">
                  Some older emails are not here yet. We will try again in a minute.
                </li>
              )}
              {chats.isLoading && <li className="p-5 text-sm text-muted-foreground">Loading…</li>}
              {chats.isError && (
                <li className="p-5 text-sm text-destructive">{chats.error.message}</li>
              )}
              {chats.isSuccess && shown.length === 0 && (
                <li className="p-8 text-center text-sm text-muted-foreground">
                  {searching
                    ? inside.isFetching || found !== search.trim()
                      ? "Searching…"
                      : "Nothing found."
                    : mail.isFetching
                      ? "Checking your email…"
                      : "No conversations here."}
                </li>
              )}
              {shown.map((c, i) => {
                const day = c.at ? dayName(c.at) : "";
                const before = shown[i - 1]?.at;
                const isNew = c.status === "new";
                return (
                  <li key={c.id} className="border-b border-border last:border-b-0">
                    {day && (i === 0 || !before || dayName(before) !== day) && (
                      <h3 className="border-b border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                        {day}
                      </h3>
                    )}
                    <button
                      onClick={() => open(c)}
                      aria-current={c.id === openId ? "true" : undefined}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left ${
                        c.id === openId ? "bg-accent" : "hover:bg-accent/60"
                      }`}
                    >
                      <ChannelIcon channel={c.channel} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span
                            className={`truncate text-[15px] ${isNew ? "font-bold" : "font-medium"}`}
                          >
                            {c.name}
                          </span>
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                            {clock(c.at)}
                          </span>
                        </span>
                        {c.subject && (
                          <span
                            className={`mt-0.5 block truncate text-sm ${isNew ? "font-semibold" : ""}`}
                          >
                            {c.subject}
                          </span>
                        )}
                        <span className="mt-0.5 flex items-center gap-2">
                          <span className="truncate text-sm text-muted-foreground">
                            {c.lastFromUs && "You: "}
                            {c.preview || "Attachment"}
                          </span>
                          {c.assignee && (
                            <span
                              title={`${c.assignee} is handling this`}
                              className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--admin-nav)] text-[11px] font-semibold text-white"
                            >
                              {c.assignee.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          {c.status === "done" && filter !== "done" && (
                            <Check
                              aria-label="Done"
                              className={`h-4 w-4 shrink-0 text-muted-foreground ${c.assignee ? "" : "ml-auto"}`}
                            />
                          )}
                          {isNew && (
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full bg-destructive ${c.assignee ? "" : "ml-auto"}`}
                            >
                              <span className="sr-only">Unread</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {!searching && chats.data?.more && (
                <li className="p-3">
                  <button
                    className={`${ghost} w-full justify-center`}
                    disabled={chats.isFetching}
                    onClick={() => setLimit(Math.min(limit + 200, 1000))}
                  >
                    {chats.isFetching ? "Loading…" : "Show older conversations"}
                  </button>
                </li>
              )}
            </ul>
          </section>

          {chat ? (
            <InboxChatView
              key={chat.id}
              chat={chat}
              connected={Boolean(chat.channel === "email" ? gmail : connections.data?.whatsapp)}
              onBack={() => setOpenId(null)}
              onStatus={(s) => {
                const before = chat.status;
                status.mutate({ id: chat.id, status: s });
                if (s !== "open") setOpenId(null);
                if (s === "done")
                  toast.success("Moved to Done", {
                    action: {
                      label: "Undo",
                      onClick: () => status.mutate({ id: chat.id, status: before }),
                    },
                  });
              }}
              onForward={setComposing}
              onChanged={refresh}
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
