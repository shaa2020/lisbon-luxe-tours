import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminCard } from "@/components/admin/AdminShell";
import {
  buildLedger,
  euro,
  todayKey,
  tourStageClass,
  TOUR_STAGE_LABEL,
} from "@/lib/booking-ledger";
import {
  Banknote,
  CalendarCheck,
  ChevronRight,
  MessageSquare,
  Star,
  UserRound,
} from "lucide-react";
import { useAdminBadges } from "@/lib/admin-stats";
import { useAuth } from "@/lib/auth";
import { GuestMessageMenu } from "@/components/admin/GuestMessages";

/**
 * Operations cockpit for the dashboard: what needs attention right now and a
 * compact departure board for today's real bookings.
 */
export function DashboardToday() {
  const date = todayKey();
  const { can } = useAuth();
  const { data: badges } = useAdminBadges();

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["dash-today-bookings", date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("travel_date", date)
        .order("travel_time", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const ids = (bookings as any[]).map((b) => b.id);

  const { data: orders = [] } = useQuery({
    queryKey: ["dash-today-orders", date, ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () =>
      (
        await supabase
          .from("orders")
          .select("booking_id,amount_total,payment_status")
          .neq("kind", "tip")
          .in("booking_id", ids)
      ).data ?? [],
  });

  const { data: manual = [] } = useQuery({
    queryKey: ["dash-today-manual", date, ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () =>
      (
        await supabase
          .from("booking_payments")
          .select("booking_id,amount_cents,direction,order_id")
          .in("booking_id", ids)
      ).data ?? [],
  });

  const { data: staff = [] } = useQuery({
    queryKey: ["dash-staff-min"],
    queryFn: async () =>
      (await supabase.from("ops_staff").select("id,name").order("name")).data ?? [],
  });

  const staffName = (id: string | null) =>
    id ? ((staff as any[]).find((s) => s.id === id)?.name ?? null) : null;

  const rows = useMemo(() => {
    return (bookings as any[])
      .map((b) => ({
        b,
        l: buildLedger(
          b,
          (orders as any[]).filter((o) => o.booking_id === b.id),
          (manual as any[]).filter((m) => m.booking_id === b.id),
        ),
      }))
      .filter(
        ({ b, l }) => (b.status || "").toLowerCase() !== "cancelled" && l.tourStage !== "cancelled",
      );
  }, [bookings, orders, manual]);

  const noGuide = rows.filter(({ b }) => !b.guide_id).length;
  const cashDue = rows.reduce((s, { l }) => s + l.dueCents, 0);
  const guests = rows.reduce((s, { b }) => s + Number(b.guests || 0), 0);

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const waiting = badges ?? { bookings: 0, messages: 0, reviews: 0 };
  const tasks = [
    waiting.bookings > 0 && {
      icon: CalendarCheck,
      text: plural(waiting.bookings, "new booking to confirm", "new bookings to confirm"),
      to: "/admin/bookings" as const,
    },
    noGuide > 0 && {
      icon: UserRound,
      text: `${plural(noGuide, "tour", "tours")} today without a guide`,
      to: "/admin/ops/today" as const,
    },
    cashDue > 0 &&
      can("orders.view") && {
        icon: Banknote,
        text: `${euro(cashDue)} still to collect on today's tours`,
        to: "/admin/reconciliation" as const,
      },
    waiting.messages > 0 &&
      can("messages.view") && {
        icon: MessageSquare,
        text: plural(waiting.messages, "unread message", "unread messages"),
        to: "/admin/messages" as const,
      },
    waiting.reviews > 0 &&
      can("reviews.manage") && {
        icon: Star,
        text: plural(waiting.reviews, "review to approve", "reviews to approve"),
        to: "/admin/reviews" as const,
      },
  ].filter((t) => !!t);

  return (
    <>
      {tasks.length > 0 && (
        <AdminCard>
          <h2 className="px-5 pb-2 pt-4 text-base">To do</h2>
          <ul className="divide-y divide-border">
            {tasks.map((t) => (
              <li key={t.text}>
                <Link
                  to={t.to}
                  className="flex min-h-12 items-center gap-3 px-5 py-2.5 text-sm hover:bg-accent"
                >
                  <t.icon className="h-4 w-4 shrink-0 text-amber-700" />
                  <span className="min-w-0 flex-1 text-foreground">{t.text}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </AdminCard>
      )}

      <AdminCard>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <h2 className="text-base">Today&apos;s tours</h2>
            {rows.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {plural(rows.length, "tour", "tours")}, {plural(guests, "guest", "guests")}
              </p>
            )}
          </div>
          {can("ops.view") && (
            <Link
              to="/admin/ops/today"
              className="text-sm font-medium text-primary hover:underline"
            >
              Open day sheet
            </Link>
          )}
        </div>

        {isLoading ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">No tours today.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {rows.map(({ b, l }) => {
              const pickup =
                b.pickup_type === "hotel"
                  ? b.pickup_place_name || "Hotel pickup"
                  : b.meetup_point_name || "No meeting point";
              return (
                <li key={b.id} className="flex items-start gap-3 px-5 py-4 sm:items-center">
                  <span className="w-13 shrink-0 text-lg font-semibold text-foreground">
                    {(b.travel_time || "--:--").slice(0, 5)}
                  </span>
                  <Link
                    to="/admin/bookings"
                    search={{ open: b.id }}
                    className="group min-w-0 flex-1"
                  >
                    <span className="block truncate text-sm font-semibold text-foreground group-hover:underline">
                      {b.customer_name} · {b.guests} {b.guests === 1 ? "guest" : "guests"}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {b.tour_title || "Tour"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {pickup} ·{" "}
                      {staffName(b.guide_id) ?? (
                        <span className="text-amber-700">No guide yet</span>
                      )}
                    </span>
                  </Link>
                  <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                    <span className="hidden sm:inline">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium ${tourStageClass(l.tourStage)}`}
                      >
                        {TOUR_STAGE_LABEL[l.tourStage]}
                      </span>
                    </span>
                    <span
                      className={`text-right text-sm font-medium sm:w-24 ${l.dueCents > 0 ? "text-amber-700" : "text-emerald-700"}`}
                    >
                      {l.dueCents > 0 ? `${euro(l.dueCents)} due` : "Paid"}
                    </span>
                    <GuestMessageMenu booking={b} dueCents={l.dueCents} compact />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </AdminCard>
    </>
  );
}
