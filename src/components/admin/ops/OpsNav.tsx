import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { useAuth } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";

/** Pages used while running the day. */
const DAILY = [
  { to: "/admin/ops/today", label: "Day sheet" },
  { to: "/admin/ops/calendar", label: "Calendar" },
  { to: "/admin/ops", label: "Dispatch" },
  { to: "/admin/ops/jobs", label: "Jobs" },
  { to: "/admin/ops/requests", label: "Guest requests" },
] as const;

/** Lists that are set up once and rarely changed. */
const LISTS: { to: string; label: string; perm: Permission }[] = [
  { to: "/admin/ops/team", label: "Guides and drivers", perm: "ops.manage" },
  { to: "/admin/ops/vehicles", label: "Vehicles", perm: "ops.manage" },
  { to: "/admin/ops/customers", label: "Customers", perm: "ops.manage" },
  { to: "/admin/ops/partners", label: "Partners", perm: "ops.manage" },
  { to: "/admin/ops/tours", label: "Tours used for jobs", perm: "ops.manage" },
  { to: "/admin/ops/payments", label: "Job payments", perm: "orders.view" },
  { to: "/admin/ops/settings", label: "Operations settings", perm: "settings.manage" },
];

const tab = (on: boolean) =>
  `inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 text-sm ${
    on
      ? "border-primary font-semibold text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground"
  }`;

export function OpsNav() {
  const { location } = useRouterState();
  const { can } = useAuth();
  const is = (to: string) =>
    location.pathname === to || (to !== "/admin/ops" && location.pathname.startsWith(`${to}/`));
  const lists = LISTS.filter((l) => can(l.perm));
  const current = lists.find((l) => is(l.to));
  return (
    <nav aria-label="Operations" className="mb-6 flex border-b border-border">
      <div className="flex min-w-0 gap-5 overflow-x-auto [scrollbar-width:none]">
        {DAILY.map((i) => (
          <Link
            key={i.to}
            to={i.to}
            aria-current={is(i.to) ? "page" : undefined}
            className={tab(is(i.to))}
          >
            {i.label}
          </Link>
        ))}
      </div>
      {lists.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger className={`${tab(!!current)} ml-5`}>
            {current?.label ?? "Lists"} <ChevronDown className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {lists.map((l) => (
              <DropdownMenuItem key={l.to} asChild>
                <Link to={l.to}>{l.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  );
}

export function OpsPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <OpsNav />
      <AdminPageHeader title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}
