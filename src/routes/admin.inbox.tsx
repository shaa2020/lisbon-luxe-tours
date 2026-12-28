import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Inbox, PenLine, RefreshCw, Search, Settings2 } from "lucide-react";
import { AdminPageHeader, AdminShell } from "@/components/admin/AdminShell";
import { InboxChatView } from "@/components/admin/InboxChatView";
import { InboxCompose } from "@/components/admin/InboxCompose";
import { InboxConnections } from "@/components/admin/InboxConnections";
import { ChannelIcon, ghost, shortTime } from "@/components/admin/inbox-ui";
import { useAuth } from "@/lib/auth";
import {
  inboxConnections,
  listInbox,
  setInboxStatus,
  syncInbox,
  type InboxChat,
} from "@/lib/inbox.functions";

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({ meta: [{ title: "Inbox · Admin" }] }),
  /** ?to=<email>&subject=<text> starts a new email, so other pages can link here. */
  validateSearch: (q: Record<string, unknown>): { to?: string; subject?: string } => ({
    ...(typeof q.to === "string" && q.to ? { to: q.to } : {}),
    ...(typeof q.subject === "string" && q.subject ? { subject: q.subject } : {}),
  }),
  component: () => (
    <AdminShell requires="messages.view">
      <InboxPage />
    </AdminShell>
  ),
});

const FILTERS = [
  { id: "all", label: "All" },
  { id: "new", label: "Unread" },
  { id: "mine", label: "Mine" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "done", label: "Done" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

function InboxPage() {
  const qc = useQueryClient();
  const { can, user } = useAuth();
  const link = Route.useSearch();
  const navigate = Route.useNavigate();
  const getConnections = useServerFn(inboxConnections);
  const getList = useServerFn(listInbox);
  const sync = useServerFn(syncInbox);
  const setStatus = useServerFn(setInboxStatus);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [composing, setComposing] = useState(false);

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

  useEffect(() => {
    if (link.to && gmail) setComposing(true);
  }, [link.to, gmail]);
  const stopComposing = () => {
    setComposing(false);
    if (link.to) navigate({ search: {}, replace: true });
  };

  const all = chats.data ?? [];
  const q = search.trim().toLowerCase();
  const shown = all.filter((c) => {
    if (q && !`${c.name} ${c.address} ${c.preview}`.toLowerCase().includes(q)) return false;
    if (filter === "done") return c.status === "done";
    if (c.status === "done" && !q) return false;
    if (filter === "mine") return Boolean(user?.email && c.assignee === user.email);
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
                <button className={ghost} onClick={() => setComposing(true)}>
                  <PenLine className="h-4 w-4" /> New email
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
          to={link.to}
          subject={link.subject}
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
        <div className="overflow-hidden rounded-xl border border-border bg-card lg:grid lg:h-[calc(100dvh-220px)] lg:min-h-[480px] lg:grid-cols-[360px_minmax(0,1fr)]">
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
              <div className="flex justify-between overflow-x-auto" role="group" aria-label="Show">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    aria-pressed={filter === f.id}
                    onClick={() => setFilter(f.id)}
                    className={`min-h-9 shrink-0 rounded-lg px-[7px] text-sm ${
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
                        {c.status === "new" && (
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
              ))}
            </ul>
          </section>

          {chat ? (
            <InboxChatView
              key={chat.id}
              chat={chat}
              connected={Boolean(chat.channel === "email" ? gmail : connections.data?.whatsapp)}
              onBack={() => setOpenId(null)}
              onStatus={(s) => {
                status.mutate({ id: chat.id, status: s });
                if (s !== "open") setOpenId(null);
              }}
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
