import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bell,
  CalendarCheck,
  ChevronDown,
  ExternalLink,
  LogOut,
  ArrowLeft,
  Menu,
  Search,
  MessageSquare,
  MessagesSquare,
  Settings,
  ShieldAlert,
  Star,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { DEFAULT_BRAND_LOGO, DEFAULT_BRAND_LOGO_WHITE, useSiteBrand } from "@/lib/brand";
import { useAdminBadges } from "@/lib/admin-stats";
import { useAdminTheme } from "@/lib/admin-theme";
import { ROLE_LABELS, type Permission } from "@/lib/permissions";
import { AdminSearch } from "@/components/admin/AdminSearch";
import { AppUpdateMenuItem } from "@/components/admin/AppUpdate";
import { InstallAppButton } from "@/components/admin/InstallAppButton";
import { AppAlertsLink, PushNotifications } from "@/components/admin/PushNotifications";
import { MOBILE_TABS, NAV_GROUPS, activeNavPath } from "@/components/admin/admin-nav";

const OPEN_GROUPS_KEY = "tt24-admin-nav";

function readOpenGroups(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(OPEN_GROUPS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Scrolls only the menu itself, never the page. */
function showInMenu(link: HTMLAnchorElement | null) {
  const nav = link?.closest("nav");
  if (!link || !nav) return;
  const a = link.getBoundingClientRect();
  const b = nav.getBoundingClientRect();
  if (a.top < b.top || a.bottom > b.bottom) nav.scrollTop += a.top - b.top - b.height / 2;
}

function Count({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold leading-none text-white ${className}`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function AdminShell({ children, requires }: { children: ReactNode; requires?: Permission }) {
  useAdminTheme();
  const { user, isAdmin, role, can, loading, signOut } = useAuth();
  const { brandName } = useSiteBrand();
  const navigate = useNavigate();
  const { location } = useRouterState();
  const { data: badges } = useAdminBadges();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState<"user" | "alerts" | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => can(n.perm)) })).filter(
        (g) => g.items.length > 0,
      ),
    [can],
  );
  const items = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const active = activeNavPath(items, location.pathname);

  const counts: Record<string, number> = {
    "/admin/bookings": badges?.bookings ?? 0,
    "/admin/inbox": badges?.inbox ?? 0,
    "/admin/messages": badges?.messages ?? 0,
    "/admin/reviews": badges?.reviews ?? 0,
  };

  useEffect(() => setOpenGroups(readOpenGroups()), []);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      navigate({ to: "/admin/login", search: { redirect: location.pathname } });
    }
  }, [loading, user, isAdmin, navigate, location.pathname]);

  useEffect(() => {
    setDrawerOpen(false);
    setSearching(false);
    setMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen && !menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDrawerOpen(false);
      setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, menu]);

  if (loading || !user || !isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center">
        <p className="text-sm text-muted-foreground">Checking access…</p>
      </div>
    );
  }

  const toggleGroup = (title: string, open: boolean) => {
    const next = { ...openGroups, [title]: !open };
    setOpenGroups(next);
    try {
      localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
    } catch {
      /* private browsing: the choice lasts until the page is closed */
    }
  };

  const roleLabel = role ? ROLE_LABELS[role] : "Admin";
  const allowed = !requires || can(requires);
  const alerts = [
    {
      to: "/admin/bookings",
      n: counts["/admin/bookings"],
      one: "new booking",
      many: "new bookings",
      icon: CalendarCheck,
    },
    {
      to: "/admin/inbox",
      n: counts["/admin/inbox"],
      one: "unread chat in your inbox",
      many: "unread chats in your inbox",
      icon: MessagesSquare,
    },
    {
      to: "/admin/messages",
      n: counts["/admin/messages"],
      one: "new contact form message",
      many: "new contact form messages",
      icon: MessageSquare,
    },
    {
      to: "/admin/reviews",
      n: counts["/admin/reviews"],
      one: "review to approve",
      many: "reviews to approve",
      icon: Star,
    },
  ].filter((a) => a.n > 0 && items.some((i) => i.to === a.to));
  const totalAlerts = alerts.reduce((sum, a) => sum + a.n, 0);

  const sidebar = (
    <>
      <Link to="/admin" className="flex h-16 shrink-0 items-center gap-3 px-5">
        <img src={DEFAULT_BRAND_LOGO_WHITE} alt={brandName} className="h-7 w-auto" />
      </Link>

      <nav
        aria-label="Admin sections"
        className="flex-1 overflow-y-auto px-3 pb-6 pt-2 [scrollbar-color:#4a4a4a_transparent] [scrollbar-width:thin]"
      >
        {groups.map((group) => {
          const hasActive = group.items.some((n) => n.to === active);
          const open = hasActive || (openGroups[group.title] ?? group.openByDefault ?? false);
          const hidden = group.items.reduce((sum, n) => sum + (counts[n.to] ?? 0), 0);
          return (
            <div key={group.title} className="mb-3">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => !hasActive && toggleGroup(group.title, open)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-xs font-medium text-[#a8a8a8] hover:text-white"
              >
                {group.title}
                {!open && <Count n={hidden} />}
                <ChevronDown
                  className={`ml-auto h-3.5 w-3.5 transition-transform ${open ? "" : "-rotate-90"} ${hasActive ? "invisible" : ""}`}
                />
              </button>
              {open && (
                <ul className="mt-0.5 space-y-0.5">
                  {group.items.map((n) => {
                    const on = n.to === active;
                    return (
                      <li key={n.to}>
                        <Link
                          to={n.to}
                          ref={on ? showInMenu : undefined}
                          aria-current={on ? "page" : undefined}
                          className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors md:min-h-9 ${
                            on
                              ? "bg-white font-semibold text-[#111111]"
                              : "text-[#dedede] hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <n.icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{n.label}</span>
                          <Count n={counts[n.to] ?? 0} className="ml-auto" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        className="flex h-12 shrink-0 items-center gap-2 border-t border-white/10 px-6 text-sm text-[#dedede] hover:text-white"
      >
        <ExternalLink className="h-4 w-4" /> View website
      </a>
    </>
  );

  return (
    <div className="min-h-[100dvh] text-foreground md:flex">
      <AppAlertsLink />
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col bg-[var(--admin-nav)] md:flex">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div
          className="fixed inset-x-0 top-0 z-40 overflow-y-auto overscroll-contain bg-background px-4 pb-8 md:hidden"
          style={{
            bottom: "calc(4rem + env(safe-area-inset-bottom))",
            paddingTop: "env(safe-area-inset-top)",
          }}
          role="dialog"
          aria-label="Menu"
        >
          <div className="flex h-16 items-center justify-between">
            <h2 className="text-xl font-semibold">Menu</h2>
            <button
              onClick={() => setDrawerOpen(false)}
              className="-mr-2 grid h-11 w-11 place-items-center rounded-lg hover:bg-accent"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav aria-label="All pages" className="space-y-6">
            {groups.map((group) => (
              <section key={group.title}>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">{group.title}</h3>
                <ul className="grid grid-cols-2 gap-2">
                  {group.items.map((n) => (
                    <li key={n.to}>
                      <Link
                        to={n.to}
                        onClick={() => setDrawerOpen(false)}
                        aria-current={n.to === active ? "page" : undefined}
                        className={`flex h-full min-h-14 items-center gap-3 rounded-xl border bg-card px-3 py-2 text-sm font-medium leading-tight active:bg-accent ${
                          n.to === active ? "border-foreground" : "border-border"
                        }`}
                      >
                        <n.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">{n.label}</span>
                        <Count n={counts[n.to] ?? 0} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <section>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">This phone</h3>
              <div className="rounded-xl border border-border bg-card p-1.5">
                <div className="px-3 pb-3 pt-2">
                  <PushNotifications compact />
                </div>
                <AppUpdateMenuItem
                  onUpdate={() => {
                    setDrawerOpen(false);
                    navigate({ to: "/admin" });
                  }}
                />
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                >
                  <ExternalLink className="h-4 w-4" /> View website
                </a>
                <button
                  onClick={() => signOut()}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-destructive hover:bg-accent"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span className="min-w-0">
                    Sign out
                    <span className="block truncate text-xs text-muted-foreground">
                      {user.email} ({roleLabel})
                    </span>
                  </span>
                </button>
              </div>
            </section>
          </nav>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 border-b border-border bg-white"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            {searching && (
              <div className="flex min-w-0 flex-1 items-center gap-1 md:hidden">
                <button
                  onClick={() => setSearching(false)}
                  className="-ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-accent"
                  aria-label="Close search"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <AdminSearch items={items} autoFocus />
              </div>
            )}
            {!searching && (
              <Link to="/admin" className="px-1 md:hidden" aria-label="Dashboard">
                <img src={DEFAULT_BRAND_LOGO} alt={brandName} className="h-[22px] w-auto" />
              </Link>
            )}
            <div className="hidden min-w-0 flex-1 md:flex">
              <AdminSearch items={items} />
            </div>

            <div
              className={`ml-auto shrink-0 items-center gap-1 ${searching ? "hidden md:flex" : "flex"}`}
            >
              <button
                onClick={() => {
                  setMenu(null);
                  setSearching(true);
                }}
                className="grid h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:bg-accent md:hidden"
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </button>
              <InstallAppButton />
              <div className="relative">
                <button
                  onClick={() => setMenu(menu === "alerts" ? null : "alerts")}
                  aria-expanded={menu === "alerts"}
                  aria-label={
                    totalAlerts ? `Notifications, ${totalAlerts} waiting` : "Notifications"
                  }
                  className="relative grid h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
                >
                  <Bell className="h-5 w-5" />
                  <Count n={totalAlerts} className="absolute -right-0.5 -top-0.5" />
                </button>
                {menu === "alerts" && (
                  <div className="absolute right-0 top-12 z-50 w-72 rounded-lg border border-border bg-card p-1.5 shadow-lg max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto">
                    <p className="px-3 py-2 text-sm font-semibold">Waiting for you</p>
                    {alerts.length === 0 && (
                      <p className="px-3 pb-3 text-sm text-muted-foreground">
                        Nothing new right now.
                      </p>
                    )}
                    {alerts.map((a) => (
                      <Link
                        key={a.to}
                        to={a.to}
                        onClick={() => setMenu(null)}
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                      >
                        <a.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {a.n} {a.n === 1 ? a.one : a.many}
                      </Link>
                    ))}
                    <div className="mt-1 border-t border-border px-3 pb-2 pt-3">
                      <PushNotifications compact />
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  onClick={() => setMenu(menu === "user" ? null : "user")}
                  aria-expanded={menu === "user"}
                  aria-label="Your account"
                  className="flex h-10 items-center gap-2 rounded-lg px-1.5 hover:bg-accent"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--admin-nav)] text-xs font-semibold text-white">
                    {(user.email ?? "A").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-36 text-left leading-tight lg:block">
                    <span className="block truncate text-sm font-medium">
                      {user.email?.split("@")[0]}
                    </span>
                    <span className="block text-xs text-muted-foreground">{roleLabel}</span>
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-muted-foreground lg:block" />
                </button>
                {menu === "user" && (
                  <div className="absolute right-0 top-12 z-50 w-60 rounded-lg border border-border bg-card p-1.5 shadow-lg">
                    <p className="truncate px-3 py-2 text-xs text-muted-foreground">{user.email}</p>
                    <div className="px-1 pb-1.5">
                      <InstallAppButton variant="full" />
                    </div>
                    {can("settings.manage") && (
                      <Link
                        to="/admin/settings"
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                      >
                        <Settings className="h-4 w-4" /> Settings
                      </Link>
                    )}
                    <AppUpdateMenuItem
                      onUpdate={() => {
                        setMenu(null);
                        navigate({ to: "/admin" });
                      }}
                    />
                    <button
                      onClick={() => signOut()}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-destructive hover:bg-accent"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        {menu && (
          <button
            className="fixed inset-0 z-20 cursor-default"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => setMenu(null)}
          />
        )}

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 pb-[calc(env(safe-area-inset-bottom)+96px)] sm:px-6 md:py-8 md:pb-16">
          {allowed ? (
            children
          ) : (
            <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-8 text-center">
              <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-destructive" />
              <h1 className="text-lg font-semibold">You can&apos;t open this page</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Your role ({roleLabel}) doesn&apos;t include it. Ask an owner if you need access.
              </p>
              <Link
                to="/admin"
                className="mt-5 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                Back to dashboard
              </Link>
            </div>
          )}
        </main>
      </div>

      <nav
        aria-label="Main sections"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex h-16">
          {MOBILE_TABS.map((tab) => {
            const n = items.find((i) => i.to === tab.to);
            if (!n) return null;
            const on = n.to === active && !drawerOpen;
            return (
              <Link
                key={n.to}
                onClick={() => setDrawerOpen(false)}
                to={n.to}
                aria-current={on ? "page" : undefined}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-xs ${
                  on ? "font-semibold text-primary" : "text-muted-foreground"
                }`}
              >
                <span className="relative">
                  <n.icon className="h-5 w-5" />
                  <Count n={counts[n.to] ?? 0} className="absolute -right-3.5 -top-2" />
                </span>
                {tab.label}
              </Link>
            );
          })}
          <button
            onClick={() => setDrawerOpen(!drawerOpen)}
            aria-expanded={drawerOpen}
            className={`flex flex-1 flex-col items-center justify-center gap-1 text-xs ${
              drawerOpen ? "font-semibold text-primary" : "text-muted-foreground"
            }`}
          >
            <Menu className="h-5 w-5" />
            Menu
          </button>
        </div>
      </nav>
    </div>
  );
}

/* ============================ Shared page primitives ============================ */

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="min-w-0 sm:grow sm:basis-64">
        <h1 className="admin-title">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AdminCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`rounded-xl border border-border bg-card ${className}`}>{children}</div>;
}

/** A row of figures that share one card, so they read as a single summary. */
export function AdminStats({
  items,
  compact = false,
}: {
  /** Two columns at every width, for side panels. */
  compact?: boolean;
  items: { label: string; value: ReactNode; note?: ReactNode; tone?: "warn" | "good" }[];
}) {
  return (
    <dl
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border ${
        compact ? "" : items.length === 5 ? "mb-6 lg:grid-cols-5" : "mb-6 lg:grid-cols-4"
      }`}
    >
      {items.map((s) => (
        <div
          key={s.label}
          className={`min-w-0 bg-card p-4 sm:px-5 last:odd:col-span-2 ${compact ? "" : "lg:last:odd:col-span-1"}`}
        >
          <dt className="truncate text-sm text-muted-foreground">{s.label}</dt>
          <dd
            className={`mt-1 truncate text-xl font-semibold sm:text-2xl ${
              s.tone === "warn"
                ? "text-amber-700"
                : s.tone === "good"
                  ? "text-emerald-700"
                  : "text-foreground"
            }`}
          >
            {s.value}
          </dd>
          {s.note && <dd className="mt-0.5 text-xs text-muted-foreground">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
