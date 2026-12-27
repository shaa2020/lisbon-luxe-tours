import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

function startOfDayISO(daysOffset = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString();
}
function startOfWeekISO() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay(); // 0=Sun
  const diff = dow === 0 ? -6 : 1 - dow; // Monday start
  d.setDate(d.getDate() + diff);
  return d.toISOString();
}
function startOfMonthISO() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d.toISOString();
}
/** Paid revenue (in EUR) for today / this week / this month. */
export function useRevenueStats() {
  return useQuery({
    queryKey: ["admin-stats", "revenue"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("amount_total, payment_status, created_at")
        .neq("kind", "tip")
        .eq("payment_status", "paid");
      if (error) throw error;
      const todayStart = startOfDayISO(0);
      const weekStart = startOfWeekISO();
      const monthStart = startOfMonthISO();
      let today = 0, week = 0, month = 0, all = 0;
      for (const o of data ?? []) {
        const cents = Number((o as any).amount_total) || 0;
        all += cents;
        const c = (o as any).created_at as string;
        if (c >= monthStart) month += cents;
        if (c >= weekStart) week += cents;
        if (c >= todayStart) today += cents;
      }
      return {
        today: today / 100,
        week: week / 100,
        month: month / 100,
        all: all / 100,
      };
    },
    refetchOnWindowFocus: false,
  });
}

/** Active bookings from tomorrow up to seven days ahead. */
export function useNextSevenDays() {
  return useQuery({
    queryKey: ["admin-stats", "next-seven-days"],
    queryFn: async () => {
      const day = (offset: number) => {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      const { data, error } = await supabase
        .from("bookings")
        .select("id, customer_name, tour_title, travel_date, travel_time, guests, status, guide_id")
        .gte("travel_date", day(1))
        .lte("travel_date", day(7))
        .not("status", "in", "(archived,cancelled)")
        .order("travel_date", { ascending: true })
        .order("travel_time", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    refetchOnWindowFocus: false,
  });
}

/**
 * Counts for sidebar/nav unread badges. These reflect real outstanding work
 * (new bookings, unread messages, reviews waiting for approval), so opening
 * the notification bell must never clear them — they only drop when the
 * underlying items are actually handled.
 */
export function useAdminBadges() {
  return useQuery({
    queryKey: ["admin-badges"],
    queryFn: async () => {
      const [newBookings, newMessages, pendingReviews, newChats] = await Promise.all([
        supabase
          .from("bookings")
          .select("*", { count: "exact", head: true })
          .eq("status", "new"),
        supabase
          .from("contact_messages")
          .select("*", { count: "exact", head: true })
          .eq("status", "new"),
        supabase
          .from("reviews")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("status", "new"),
      ]);
      return {
        bookings: newBookings.count ?? 0,
        messages: newMessages.count ?? 0,
        reviews: pendingReviews.count ?? 0,
        inbox: newChats.count ?? 0,
      };
    },
    refetchInterval: 60_000,
  });
}
