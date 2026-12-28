import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminPageHeader, AdminShell } from "@/components/admin/AdminShell";
import { useSiteBrand } from "@/lib/brand";
import { toast } from "sonner";
import { Mail, MessageCircle, Phone, Check, Copy, Download, Loader2, Clock, SlidersHorizontal } from "lucide-react";
import { adminRequestPayment, adminSendBookingEmail } from "@/lib/bookings-admin.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  adminCreateModificationCheckout,
  adminListModifications,
  adminApplyModification,
  adminWaiveModification,
  getMolliePaymentUrl,
} from "@/lib/booking-changes.functions";
import { BookingCreateDialog } from "@/components/admin/BookingCreateDialog";
import { BookingManagePanel } from "@/components/admin/BookingManagePanel";
import { BookingOpsPanel } from "@/components/admin/BookingOpsPanel";
import { BookingsCalendar } from "@/components/admin/BookingsCalendar";
import { GuestMessageHistory } from "@/components/admin/GuestMessages";
import { BookingActions } from "@/components/admin/BookingActions";
import { ChevronDown } from "lucide-react";
import {
  buildLedger,
  euro,
  tourStageClass,
  paymentStateClass,
  TOUR_STAGE_LABEL,
  PAYMENT_STATE_LABEL,
  type BookingLedger,
} from "@/lib/booking-ledger";

export const Route = createFileRoute("/admin/bookings")({
  /** ?open=<booking id> opens that booking, so other pages can link straight to it. */
  validateSearch: (search: Record<string, unknown>): { open?: string } =>
    typeof search.open === "string" && search.open ? { open: search.open } : {},
  component: BookingsInbox,
});

type CustomSelection = {
  id: string;
  category: "vehicle" | "duration" | "destination" | "addon" | string;
  name: string;
  price_cents: number;
};

type Booking = {
  id: string;
  booking_reference?: string | null;
  tour_status?: string | null;
  travel_time?: string | null;
  amount_total?: number | null;
  refund_cents?: number | null;
  tip_cents?: number | null;
  tour_slug: string | null;
  tour_title: string | null;
  customer_name: string;
  email: string;
  phone: string | null;
  travel_date: string | null;
  option_duration_label?: string | null;
  guests: number;
  notes: string | null;
  total_estimate: number | null;
  status: string;
  payment_status: string | null;
  custom_selections: CustomSelection[] | null;
  created_at: string;
};

const CAT_LABEL: Record<string, string> = {
  vehicle: "Vehicle",
  duration: "Duration",
  destination: "Destinations",
  addon: "Add-ons",
};
const CAT_ORDER = ["vehicle", "duration", "destination", "addon"];

const STATUSES = ["new", "quoted", "confirmed", "done", "archived"] as const;

const SECTIONS = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "payment_due", label: "Payment due" },
  { id: "completed_due", label: "Done, still owed" },
  { id: "history", label: "History" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
] as const;

const fold = "group mt-3 rounded-lg border border-border px-4 open:pb-4";
const foldTitle =
  "flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden";

const STATUS_LABEL: Record<string, string> = {
  new: "New, to confirm",
  quoted: "Quote sent",
  confirmed: "Confirmed",
  done: "Done",
  archived: "Archived",
  cancelled: "Cancelled",
};

const tourDay = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", opts);

function BookingsInbox() {
  const qc = useQueryClient();
  useSiteBrand();
  const { open: openId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [editOpen, setEditOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [section, setSection] = useState<string>("today");
  const [autoSectionDone, setAutoSectionDone] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"all" | "custom" | "standard">("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showPay, setShowPay] = useState<Record<string, boolean>>({});
  const [editGuests, setEditGuests] = useState<number | "">("");
  const [editAmount, setEditAmount] = useState<number | "">("");
  const [editNote, setEditNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [pickedTemplate, setPickedTemplate] = useState<Record<string, string>>({});
  const [paymentPercent, setPaymentPercent] = useState<Record<string, number>>({});

  const { data: emailTemplates = [] } = useQuery({
    queryKey: ["admin-email-templates-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_templates")
        .select("key,label")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createCheckout = useServerFn(adminCreateModificationCheckout);
  const listMods = useServerFn(adminListModifications);
  const applyMod = useServerFn(adminApplyModification);
  const waiveMod = useServerFn(adminWaiveModification);
  const getPaymentUrl = useServerFn(getMolliePaymentUrl);
  const sendBookingEmail = useServerFn(adminSendBookingEmail);
  const requestPayment = useServerFn(adminRequestPayment);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Booking[];
    },
  });

  const { data: paidOrders = [] } = useQuery({
    queryKey: ["admin-bookings-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("booking_id,amount_total,payment_status")
        .neq("kind", "tip");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: manualPayments = [] } = useQuery({
    queryKey: ["admin-bookings-manual-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("booking_payments")
        .select("booking_id,amount_cents,direction,order_id");
      if (error) throw error;
      return data ?? [];
    },
  });

  const ledgers = useMemo(() => {
    const ordersBy: Record<string, any[]> = {};
    for (const o of paidOrders as any[]) {
      if (o.booking_id) (ordersBy[o.booking_id] ??= []).push(o);
    }
    const manualBy: Record<string, any[]> = {};
    for (const m of manualPayments as any[]) {
      if (m.booking_id) (manualBy[m.booking_id] ??= []).push(m);
    }
    const out: Record<string, BookingLedger> = {};
    for (const b of bookings) {
      out[b.id] = buildLedger(b as any, ordersBy[b.id] ?? [], manualBy[b.id] ?? []);
    }
    return out;
  }, [bookings, paidOrders, manualPayments]);

  const bySource =
    sourceFilter === "custom"
      ? bookings.filter((b) => b.tour_slug === "custom")
      : sourceFilter === "standard"
        ? bookings.filter((b) => b.tour_slug !== "custom")
        : bookings;
  const q = search.trim().toLowerCase();

  const inSection = (b: Booking, id: string) => {
    const l = ledgers[b.id];
    if (!l) return id === "all";
    if (id === "all") return true;
    if (id === "payment_due")
      return l.dueCents > 0 && l.tourStage !== "cancelled" && l.section !== "history";
    return l.section === id;
  };

  const filtered = bySource
    .filter((b) => inSection(b, section))
    .filter((b) => {
      if (!q) return true;
      return (
        b.customer_name?.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        (b.booking_reference ?? "").toLowerCase().includes(q) ||
        b.email?.toLowerCase().includes(q) ||
        (b.phone ?? "").toLowerCase().includes(q) ||
        (b.tour_title ?? "").toLowerCase().includes(q)
      );
    })
    .filter((b) => {
      if (!dateFrom && !dateTo) return true;
      if (!b.travel_date) return false;
      if (dateFrom && b.travel_date < dateFrom) return false;
      if (dateTo && b.travel_date > dateTo) return false;
      return true;
    })
    .sort((a, b) => {
      const ad = a.travel_date ?? "";
      const bd = b.travel_date ?? "";
      const past = section === "history" || section === "cancelled" || section === "completed_due";
      if (ad !== bd) return past ? bd.localeCompare(ad) : ad.localeCompare(bd);
      return (a.travel_time ?? "").localeCompare(b.travel_time ?? "");
    });

  const counts = SECTIONS.reduce(
    (acc, s) => ({ ...acc, [s.id]: bySource.filter((b) => inSection(b, s.id)).length }),
    {} as Record<string, number>,
  );
  const customCount = bookings.filter((b) => b.tour_slug === "custom").length;

  // Open on Today when there is something today, otherwise on Upcoming.
  useEffect(() => {
    if (autoSectionDone || bookings.length === 0) return;
    setAutoSectionDone(true);
    if (openId) return;
    if ((counts.today ?? 0) === 0) setSection("upcoming");
  }, [autoSectionDone, bookings.length, counts.today, openId]);

  const openBooking = (id: string) => {
    setView("list");
    setSection("all");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setSourceFilter("all");
    setExpandedId(id);
    setEditGuests(bookings.find((b) => b.id === id)?.guests ?? "");
    setEditAmount("");
    setEditNote("");
    setTimeout(
      () => document.getElementById(`booking-${id}`)?.scrollIntoView({ block: "start" }),
      80,
    );
  };

  useEffect(() => {
    if (!openId || bookings.length === 0) return;
    if (bookings.some((b) => b.id === openId)) openBooking(openId);
    else toast.error("That booking no longer exists");
    // Clear the address so the same link works again later.
    navigate({ search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, bookings]);

  const exportCsv = () => {
    const headers = [
      "Created",
      "Status",
      "Payment",
      "Source",
      "Customer",
      "Email",
      "Phone",
      "Tour",
      "Travel date",
      "Guests",
      "Total (EUR)",
      "Notes",
    ];
    const escape = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = filtered.map((b) => [
      new Date(b.created_at).toISOString(),
      b.status,
      b.payment_status ?? "",
      b.tour_slug === "custom" ? "custom" : "standard",
      b.customer_name,
      b.email,
      b.phone ?? "",
      b.tour_title ?? "",
      b.travel_date ?? "",
      b.guests,
      b.total_estimate ?? "",
      (b.notes ?? "").replace(/\n/g, " "),
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Status updated");
    qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    qc.invalidateQueries({ queryKey: ["admin-count", "bookings"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this booking? This can't be undone.")) return;
    const { error } = await supabase.from("bookings").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    qc.invalidateQueries({ queryKey: ["admin-count", "bookings"] });
  };

  const waLink = (b: Booking) => {
    // Only build a WhatsApp link when the CUSTOMER provided a phone number.
    // Falling back to business.whatsappPhone would open a chat with ourselves.
    if (!b.phone) return null;
    const num = b.phone.replace(/[^\d]/g, "");
    if (!num) return null;
    const msg = `Hi ${b.customer_name}, thanks for your booking request${
      b.tour_title ? ` for "${b.tour_title}"` : ""
    }${b.travel_date ? ` on ${b.travel_date}` : ""}. We'd love to confirm the details with you.`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  };

  const customerMessage = (b: Booking) =>
    `Hi ${b.customer_name}, thanks for your booking${b.tour_title ? ` for "${b.tour_title}"` : ""}${
      b.travel_date ? ` on ${new Date(b.travel_date).toLocaleDateString("en-GB")}` : ""
    } for ${b.guests} guest${b.guests === 1 ? "" : "s"}. Your reference is #${b.id
      .slice(0, 8)
      .toUpperCase()}. See you soon — TukTuk24`;

  const sendDirect = async (b: Booking, templateKey: string, label: string) => {
    setSendingKey(`${b.id}:${templateKey}`);
    try {
      const res: any = await sendBookingEmail({
        data: { bookingId: b.id, templateKey, overrides: {} },
      });
      if (res?.queued) toast.success(`${label} queued for ${b.email}`);
      else toast.error("Recipient is unsubscribed or blocked");
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    } catch (err) {
      toast.error((err as Error).message || "Could not send the email");
    } finally {
      setSendingKey(null);
    }
  };

  const sendPaymentRequest = async (b: Booking) => {
    const percent = paymentPercent[b.id] ?? 20;
    setSendingKey(`${b.id}:payment_request`);
    try {
      const res = await requestPayment({ data: { id: b.id, percent } });
      toast.success(
        `${percent === 100 ? "Full payment" : `${percent}% payment`} request for €${(
          res.requestCents / 100
        ).toFixed(2)} emailed to ${b.email}`,
      );
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    } catch (err) {
      toast.error((err as Error).message || "Could not send the payment request");
    } finally {
      setSendingKey(null);
    }
  };

  const reviewRequestWa = (b: Booking) => {
    if (!b.phone) return null;
    const num = b.phone.replace(/[^\d]/g, "");
    if (!num) return null;
    const msg = `Hi ${b.customer_name}, thanks for riding with TukTuk24${
      b.tour_title ? ` (${b.tour_title})` : ""
    }! If you enjoyed it, would you mind leaving us a quick review? https://tuktuk24lisbon.com/reviews`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  };

  const { data: modifications = [] } = useQuery({
    queryKey: ["admin-booking-modifications", expandedId],
    queryFn: async () => {
      if (!expandedId) return [];
      return listMods({ data: { bookingId: expandedId } });
    },
    enabled: !!expandedId,
  });

  const toggleExpanded = (id: string, guests: number) => {
    setEditOpen(false);
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    setEditGuests(guests);
    setEditAmount("");
    setEditNote("");
  };

  const generatePaymentLink = async (
    b: Booking,
    changeType: "add_guests" | "extend_duration" | "admin_adjustment",
  ) => {
    setGenerating(true);
    try {
      const newGuests = typeof editGuests === "number" ? editGuests : undefined;
      const newAmountCents =
        typeof editAmount === "number" ? Math.round(editAmount * 100) : undefined;
      const res = await createCheckout({
        data: {
          bookingId: b.id,
          changeType,
          newGuests,
          newAmountCents,
          note: editNote.trim() || null,
        },
      });

      if (res.mode === "pay" && "url" in res && res.url) {
        await navigator.clipboard.writeText(res.url);
        toast.success("Payment link copied to clipboard");
      } else if (res.mode === "waived") {
        toast.success("Change recorded with no extra charge");
        qc.invalidateQueries({ queryKey: ["admin-bookings"] });
        qc.invalidateQueries({ queryKey: ["admin-booking-modifications", expandedId] });
      } else {
        toast.success("Change request recorded");
      }
    } catch (err) {
      toast.error((err as Error).message || "Could not create checkout");
    } finally {
      setGenerating(false);
    }
  };

  const applyWithoutPayment = async (modId: string) => {
    try {
      await applyMod({ data: { modificationId: modId } });
      toast.success("Change applied");
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-booking-modifications", expandedId] });
    } catch (err) {
      toast.error((err as Error).message || "Could not apply change");
    }
  };

  const waiveAndApply = async (modId: string) => {
    try {
      await waiveMod({ data: { modificationId: modId } });
      await applyMod({ data: { modificationId: modId } });
      toast.success("Change waived and applied");
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-booking-modifications", expandedId] });
    } catch (err) {
      toast.error((err as Error).message || "Could not waive change");
    }
  };

  const paymentLinkMailto = (b: Booking, url: string) => {
    const subject = `Payment link for your booking change — TukTuk24`;
    const body = `Hi ${b.customer_name},\n\nWe've updated your booking. Please use the link below to pay the difference:\n\n${url}\n\nLet us know if you have any questions.\n\nBest,\nTukTuk24`;
    return `mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <AdminShell requires="bookings.view">
      <AdminPageHeader
        title="Bookings"
        description="Tap a booking to see the details, message the guest or change it."
        actions={
          <>
            <div
              className="flex rounded-lg border border-input bg-white p-1"
              role="group"
              aria-label="View"
            >
              {(["list", "calendar"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`h-8 rounded-md px-3 text-sm font-medium first-letter:uppercase ${
                    view === v
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <BookingCreateDialog />
          </>
        }
      />

      {view === "calendar" && (
        <BookingsCalendar bookings={bookings as any} ledgers={ledgers} onOpen={openBooking} />
      )}

      <div className="mb-4 flex gap-5 overflow-x-auto border-b border-border [scrollbar-width:none]">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}
            className={`h-11 shrink-0 whitespace-nowrap border-b-2 px-0.5 text-sm ${
              section === s.id
                ? "border-primary font-semibold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {s.label}{" "}
            <span className="ml-0.5 text-xs text-muted-foreground">{counts[s.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:flex-wrap sm:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name, email, phone, tour or reference"
          aria-label="Search bookings"
          className="h-10 min-w-0 rounded-lg border px-3 text-sm sm:min-w-56 sm:flex-1"
        />
        <button
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-white px-3 text-sm font-medium sm:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </button>
        <div
          className={`${showFilters ? "grid" : "hidden"} col-span-2 grid-cols-2 gap-2 sm:contents`}
        >
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
            aria-label="Type of tour"
            className="col-span-2 h-10 rounded-lg border px-3 text-sm"
          >
            <option value="all">All tours ({bookings.length})</option>
            <option value="standard">Standard tours ({bookings.length - customCount})</option>
            <option value="custom">Custom requests ({customCount})</option>
          </select>
          <label className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            From
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border px-2 text-sm"
            />
          </label>
          <label className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            To
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border px-2 text-sm"
            />
          </label>
          {(search || dateFrom || dateTo || sourceFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setDateFrom("");
                setDateTo("");
                setSourceFilter("all");
              }}
              className="h-10 rounded-lg px-3 text-sm font-medium text-primary hover:bg-accent"
            >
              Clear filters
            </button>
          )}
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-input bg-white px-3 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            {search || dateFrom || dateTo || sourceFilter !== "all"
              ? "No bookings match these filters."
              : section === "today"
                ? "No tours today."
                : section === "history"
                  ? "Finished, fully paid bookings will appear here."
                  : "No bookings here."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {filtered.map((b) => {
            const l = ledgers[b.id];
            const isOpen = expandedId === b.id;
            return (
              <article
                key={b.id}
                id={`booking-${b.id}`}
                className="scroll-mt-20 border-b border-border last:border-b-0"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleExpanded(b.id, b.guests)}
                  className={`grid w-full grid-cols-[3.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3.5 text-left sm:grid-cols-[5.5rem_minmax(0,1fr)_auto_6.5rem_1.25rem] sm:gap-x-4 sm:px-5 ${
                    isOpen ? "bg-accent" : "hover:bg-accent"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      {b.travel_date
                        ? tourDay(b.travel_date, { day: "numeric", month: "short" })
                        : "No date"}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {b.travel_time ? String(b.travel_time).slice(0, 5) : "No time"}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {b.customer_name}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {b.tour_title || "Custom request"} · {b.guests}{" "}
                      {b.guests === 1 ? "guest" : "guests"}
                    </span>
                  </span>
                  <span className="col-start-2 col-end-4 row-start-2 mt-1.5 flex flex-wrap gap-1.5 sm:col-start-3 sm:col-end-4 sm:row-start-1 sm:mt-0 sm:justify-end">
                    {b.status === "new" && (
                      <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                        New
                      </span>
                    )}
                    {l && (
                      <>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${tourStageClass(l.tourStage)}`}
                        >
                          {TOUR_STAGE_LABEL[l.tourStage]}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${paymentStateClass(l.paymentState)}`}
                        >
                          {PAYMENT_STATE_LABEL[l.paymentState]}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="col-start-3 row-start-1 text-right sm:col-start-4">
                    {l && l.totalCents > 0 && (
                      <>
                        <span className="block text-sm font-semibold text-foreground">
                          {euro(l.totalCents)}
                        </span>
                        {l.dueCents > 0 && l.tourStage !== "cancelled" && (
                          <span className="block text-xs text-amber-700">
                            {euro(l.dueCents)} due
                          </span>
                        )}
                      </>
                    )}
                  </span>
                  <ChevronDown
                    className={`hidden h-4 w-4 text-muted-foreground transition-transform sm:col-start-5 sm:row-start-1 sm:block ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-border px-4 py-5 sm:px-5">
                    <div className="mb-5 flex gap-2 sm:hidden">
                      {(b.phone
                        ? [
                            [`tel:${b.phone}`, Phone, "Call"],
                            [`https://wa.me/${b.phone.replace(/\D/g, "")}`, MessageCircle, "WhatsApp"],
                            [`mailto:${b.email}`, Mail, "Email"],
                          ] as const
                        : [[`mailto:${b.email}`, Mail, "Email"]] as const
                      ).map(([href, Icon, label]) => (
                        <a
                          key={label}
                          href={href}
                          target={href.startsWith("https") ? "_blank" : undefined}
                          rel="noreferrer"
                          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm font-medium active:bg-accent"
                        >
                          <Icon className="h-4 w-4" /> {label}
                        </a>
                      ))}
                    </div>
                    <dl className="mb-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">Email</dt>
                        <dd>
                          <button
                            type="button"
                            title="Copy email address"
                            onClick={() => {
                              navigator.clipboard?.writeText(b.email);
                              toast.success("Email copied");
                            }}
                            className="max-w-full truncate text-left font-medium text-foreground hover:underline"
                          >
                            {b.email}
                          </button>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Phone</dt>
                        <dd className="font-medium text-foreground">
                          {b.phone ? (
                            <a href={`tel:${b.phone}`} className="hover:underline">
                              {b.phone}
                            </a>
                          ) : (
                            "Not given"
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Tour date</dt>
                        <dd className="font-medium text-foreground">
                          {b.travel_date
                            ? tourDay(b.travel_date, {
                                weekday: "long",
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })
                            : "Not chosen"}
                          {b.option_duration_label ? `, ${b.option_duration_label}` : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Reference</dt>
                        <dd>
                          <button
                            type="button"
                            title="Copy reference"
                            onClick={() => {
                              navigator.clipboard?.writeText(b.booking_reference || b.id);
                              toast.success("Booking reference copied");
                            }}
                            className="font-medium text-foreground hover:underline"
                          >
                            {b.booking_reference || `#${b.id.slice(0, 8).toUpperCase()}`}
                          </button>
                        </dd>
                      </div>
                      {l && l.totalCents > 0 && (
                        <div>
                          <dt className="text-xs text-muted-foreground">Payment</dt>
                          <dd className="font-medium text-foreground">
                            {euro(l.paidCents)} paid of {euro(l.totalCents)}
                          </dd>
                        </div>
                      )}
                      {Number(b.tip_cents || 0) > 0 && (
                        <div>
                          <dt className="text-xs text-muted-foreground">Guide tip</dt>
                          <dd className="font-medium text-foreground">
                            {euro(Number(b.tip_cents))}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {b.tour_slug === "custom" &&
                      Array.isArray(b.custom_selections) &&
                      b.custom_selections.length > 0 && (
                        <div className="rounded-md border border-primary/20 bg-primary/5 p-3 mb-4">
                          <p className="text-xs first-letter:uppercase text-primary font-semibold mb-2">
                            Custom tour selections
                            {b.payment_status && (
                              <span className="ml-2 normal-case tracking-normal text-muted-foreground font-normal">
                                ·{" "}
                                {b.payment_status === "request"
                                  ? "Quote request"
                                  : `Payment: ${b.payment_status}`}
                              </span>
                            )}
                          </p>
                          <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
                            {CAT_ORDER.flatMap((cat) => {
                              const items = b.custom_selections!.filter((s) => s.category === cat);
                              if (items.length === 0) return [];
                              return [
                                <div key={cat} className="col-span-full mt-1 first:mt-0">
                                  <p className="text-xs first-letter:uppercase text-muted-foreground">
                                    {CAT_LABEL[cat] ?? cat}
                                  </p>
                                </div>,
                                ...items.map((s) => (
                                  <div key={s.id} className="flex justify-between gap-3 pl-1">
                                    <span className="text-foreground">{s.name}</span>
                                    <span className="text-muted-foreground tabular-nums">
                                      {s.price_cents === 0
                                        ? "—"
                                        : `€${(s.price_cents / 100).toFixed(0)}`}
                                    </span>
                                  </div>
                                )),
                              ];
                            })}
                          </div>
                        </div>
                      )}

                    {b.notes && (
                      <div className="rounded-md bg-muted/40 border border-border p-3 text-sm text-foreground mb-4 whitespace-pre-wrap">
                        {b.notes}
                      </div>
                    )}

                    <div className="space-y-3">
                      <BookingActions
                        booking={b}
                        dueCents={ledgers[b.id]?.dueCents ?? 0}
                        waLink={waLink(b)}
                        reviewWaLink={reviewRequestWa(b)}
                        emailTemplates={emailTemplates as any}
                        sendingKey={sendingKey}
                        onEmail={(key, label) => sendDirect(b, key, label)}
                        canRequestPayment={
                          b.total_estimate != null &&
                          b.total_estimate > 0 &&
                          b.payment_status !== "paid" &&
                          b.status !== "cancelled"
                        }
                        onTogglePayment={() => setShowPay((s) => ({ ...s, [b.id]: !s[b.id] }))}
                        onCopyMessage={() => {
                          navigator.clipboard?.writeText(customerMessage(b));
                          toast.success("Message copied");
                        }}
                        onCopyLink={() => {
                          navigator.clipboard?.writeText(
                            `${window.location.origin}/booking/manage`,
                          );
                          toast.success("Booking link copied");
                        }}
                        onEdit={() => {
                          setEditOpen(true);
                        }}
                        onDelete={() => remove(b.id)}
                      />

                      {showPay[b.id] && b.total_estimate != null && b.total_estimate > 0 && (
                        <div className="rounded-lg border border-border bg-muted/40 p-3">
                          <p className="text-xs font-semibold mb-2">Send payment request</p>
                          <div className="flex flex-wrap items-center gap-2">
                            {[20, 50, 70, 100].map((percent) => {
                              const selected = (paymentPercent[b.id] ?? 20) === percent;
                              return (
                                <button
                                  key={percent}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() =>
                                    setPaymentPercent((current) => ({
                                      ...current,
                                      [b.id]: percent,
                                    }))
                                  }
                                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                                    selected
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border bg-background hover:border-primary"
                                  }`}
                                >
                                  {percent === 100 ? "Full amount" : `${percent}%`}
                                </button>
                              );
                            })}
                            <span className="text-xs text-muted-foreground">
                              €
                              {((b.total_estimate * (paymentPercent[b.id] ?? 20)) / 100).toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => sendPaymentRequest(b)}
                              disabled={sendingKey === `${b.id}:payment_request`}
                              className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-semibold text-background disabled:opacity-50"
                            >
                              {sendingKey === `${b.id}:payment_request` ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Mail className="w-4 h-4" />
                              )}
                              Email request
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                          Status
                          <select
                            value={b.status}
                            onChange={(e) => updateStatus(b.id, e.target.value)}
                            className="h-9 rounded-lg border px-3 text-sm"
                          >
                            {[...new Set<string>([...STATUSES, b.status])].map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABEL[s] ?? s}
                              </option>
                            ))}
                          </select>
                        </label>
                        {l?.dueCents > 0 && (
                          <Link
                            to="/admin/reconciliation"
                            className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-amber-50 px-3 text-sm font-medium text-amber-900 hover:bg-amber-100"
                          >
                            Settle {euro(l.dueCents)}
                          </Link>
                        )}
                      </div>
                    </div>

                    {expandedId === b.id && (
                      <BookingOpsPanel booking={b as any} ledger={ledgers[b.id]} />
                    )}

                    <details
                      open={editOpen}
                      onToggle={(e) => setEditOpen(e.currentTarget.open)}
                      className={fold}
                    >
                      <summary className={foldTitle}>
                        Edit details, email the guest, refund or cancel
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                      </summary>
                      <BookingManagePanel booking={b} />
                    </details>

                    <details className={fold}>
                      <summary className={foldTitle}>
                        Charge for extra guests or time
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="pt-2">
                        <div className="grid sm:grid-cols-2 gap-4 mb-4">
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">
                              New guest count
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={editGuests}
                              onChange={(e) =>
                                setEditGuests(e.target.value === "" ? "" : Number(e.target.value))
                              }
                              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-muted-foreground mb-1">
                              New total amount (€)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={editAmount}
                              onChange={(e) =>
                                setEditAmount(e.target.value === "" ? "" : Number(e.target.value))
                              }
                              placeholder="Leave blank to auto-calculate"
                              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs text-muted-foreground mb-1">Note</label>
                            <input
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              placeholder="Reason for change"
                              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-6">
                          <button
                            onClick={() => generatePaymentLink(b, "add_guests")}
                            disabled={generating}
                            className="inline-flex items-center gap-1.5 rounded-md bg-primary text-primary-foreground px-3 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
                          >
                            {generating ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                            Link for extra guests
                          </button>
                          <button
                            onClick={() => generatePaymentLink(b, "extend_duration")}
                            disabled={generating || typeof editAmount !== "number"}
                            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-white text-foreground px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
                          >
                            {generating ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Clock className="w-4 h-4" />
                            )}
                            Link for extra time
                          </button>
                          <button
                            onClick={() => generatePaymentLink(b, "admin_adjustment")}
                            disabled={generating || typeof editAmount !== "number"}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                          >
                            Custom adjustment
                          </button>
                        </div>

                        {modifications.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold first-letter:uppercase text-muted-foreground mb-3">
                              Change history
                            </p>
                            <div className="space-y-2">
                              {modifications.map((m: any) => (
                                <div
                                  key={m.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 p-3 text-sm"
                                >
                                  <div>
                                    <p className="font-medium capitalize">
                                      {m.change_type.replace(/_/g, " ")}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Diff: €{(m.difference_cents / 100).toFixed(2)} · Status:{" "}
                                      {m.status} · Payment: {m.payment_status}
                                    </p>
                                    {m.notes && (
                                      <p className="text-xs text-muted-foreground mt-1">
                                        {m.notes}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {m.status !== "applied" &&
                                      m.payment_status === "pending" &&
                                      m.difference_cents > 0 &&
                                      m.stripe_session_id && (
                                        <>
                                          <button
                                            onClick={async () => {
                                              const { url } = await getPaymentUrl({
                                                data: { sessionId: m.stripe_session_id },
                                              });
                                              if (url) {
                                                await navigator.clipboard.writeText(url);
                                                toast.success("Link copied");
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs hover:bg-muted"
                                          >
                                            <Copy className="w-3 h-3" /> Copy link
                                          </button>
                                          <button
                                            onClick={async () => {
                                              const { url } = await getPaymentUrl({
                                                data: { sessionId: m.stripe_session_id },
                                              });
                                              if (url) {
                                                window.location.href = paymentLinkMailto(b, url);
                                              } else {
                                                toast.error("Payment link not available");
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 rounded-md bg-primary text-primary-foreground px-2 py-1 text-xs hover:bg-primary/90"
                                          >
                                            <Mail className="w-3 h-3" /> Email link
                                          </button>
                                        </>
                                      )}
                                    {m.status !== "applied" && m.payment_status === "paid" && (
                                      <button
                                        onClick={() => applyWithoutPayment(m.id)}
                                        className="inline-flex items-center gap-1 rounded-md bg-primary text-white px-2 py-1 text-xs hover:bg-primary/90"
                                      >
                                        <Check className="w-3 h-3" /> Apply
                                      </button>
                                    )}
                                    {m.status !== "applied" && m.difference_cents <= 0 && (
                                      <button
                                        onClick={() => waiveAndApply(m.id)}
                                        className="inline-flex items-center gap-1 rounded-md bg-primary text-white px-2 py-1 text-xs hover:bg-primary/90"
                                      >
                                        <Check className="w-3 h-3" /> Apply free
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </details>
                    <div className="mt-3">
                      <GuestMessageHistory bookingId={b.id} />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
