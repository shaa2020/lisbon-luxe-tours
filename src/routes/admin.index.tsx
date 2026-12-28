import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";
import { AppUpdateCard } from "@/components/admin/AppUpdate";
import { PushNotifications } from "@/components/admin/PushNotifications";
import { AdminCard, AdminPageHeader, AdminShell, AdminStats } from "@/components/admin/AdminShell";
import { BookingCreateDialog } from "@/components/admin/BookingCreateDialog";
import { CruiseArrivals } from "@/components/admin/CruiseArrivals";
import { DashboardToday } from "@/components/admin/DashboardToday";
import { SiteStatus } from "@/components/admin/SiteStatus";
import { useAdminPromotions, isPromotionLive } from "@/lib/promotions";
import { useNextSevenDays, useRevenueStats } from "@/lib/admin-stats";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

function AdminDashboard() {
  const { can } = useAuth();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <AdminShell requires="dashboard.view">
      <AdminPageHeader
        title={greeting}
        description={now.toLocaleDateString("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
        actions={
          <>
            {can("ops.view") && (
              <Link
                to="/admin/ops/today"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-white px-4 text-sm font-semibold hover:bg-accent"
              >
                <ClipboardList className="h-4 w-4" /> Day sheet
              </Link>
            )}
            {can("bookings.edit") && <BookingCreateDialog />}
          </>
        }
      />

      <AppUpdateCard />
      <PushNotifications prompt />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {can("bookings.view") && <DashboardToday />}
          {can("bookings.view") && <NextDays />}
        </div>
        <div className="min-w-0 space-y-6">
          {can("revenue.view") && <Revenue />}
          {can("bookings.view") && <CruiseArrivals />}
          {can("marketing.manage") && <Promotion />}
          {can("bookings.view") && <SiteStatus />}
        </div>
      </div>
    </AdminShell>
  );
}

function Revenue() {
  const { data, isLoading } = useRevenueStats();
  const eur = (v?: number) =>
    isLoading
      ? "…"
      : v == null
        ? "—"
        : `€${v.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
  return (
    <section>
      <h2 className="mb-2 text-base">Paid online</h2>
      <AdminStats
        compact
        items={[
          { label: "Today", value: eur(data?.today) },
          { label: "This week", value: eur(data?.week) },
          { label: "This month", value: eur(data?.month) },
          { label: "All time", value: eur(data?.all) },
        ]}
      />
    </section>
  );
}

function NextDays() {
  const { data = [], isLoading } = useNextSevenDays();
  const days = [...new Set(data.map((b) => b.travel_date as string))];
  return (
    <AdminCard>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h2 className="text-base">Next 7 days</h2>
        <Link to="/admin/bookings" className="text-sm font-medium text-primary hover:underline">
          All bookings
        </Link>
      </div>
      {isLoading ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">Loading…</p>
      ) : days.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">
          No tours booked for the next 7 days.
        </p>
      ) : (
        days.map((d) => (
          <div key={d}>
            <h3 className="border-y border-border bg-muted px-5 py-2 text-xs text-muted-foreground">
              {dayLabel(d)}
            </h3>
            <ul className="divide-y divide-border">
              {data
                .filter((b) => b.travel_date === d)
                .map((b) => (
                  <li key={b.id}>
                    <Link
                      to="/admin/bookings"
                      search={{ open: b.id }}
                      className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 hover:bg-accent"
                    >
                      <span className="text-sm font-semibold">
                        {(b.travel_time || "--:--").slice(0, 5)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {b.customer_name}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {b.tour_title || "Custom tour"} · {b.guests}{" "}
                          {b.guests === 1 ? "guest" : "guests"}
                        </span>
                      </span>
                      {b.status === "new" ? (
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                          New
                        </span>
                      ) : (
                        !b.guide_id && <span className="text-xs text-amber-700">No guide</span>
                      )}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))
      )}
    </AdminCard>
  );
}

function Promotion() {
  const { data } = useAdminPromotions();
  const live = (data ?? []).filter((p) => isPromotionLive(p));
  return (
    <AdminCard className="p-5">
      <h2 className="text-base">Promotions</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {live.length
          ? `Showing on the website: ${live[0].headline}`
          : "Nothing running on the website."}
      </p>
      <Link
        to="/admin/promotions"
        className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
      >
        {live.length ? "Manage promotions" : "Create a promotion"}
      </Link>
    </AdminCard>
  );
}
