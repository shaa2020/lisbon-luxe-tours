import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Map, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import type { NavItem } from "@/components/admin/admin-nav";

type Hit = {
  key: string;
  title: string;
  detail: string;
  icon: NavItem["icon"];
  go: () => void;
};

/** One box that finds pages, bookings (name, email, phone, reference) and tours. */
export function AdminSearch({ items, autoFocus }: { items: NavItem[]; autoFocus?: boolean }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Characters with a meaning in the filter syntax are dropped.
    const t = setTimeout(() => setTerm(query.replace(/[,()%*\\"]/g, " ").trim()), 200);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  const canBookings = can("bookings.view");
  const canTours = can("tours.manage");
  const { data, isFetching } = useQuery({
    queryKey: ["admin-search", term, canBookings, canTours],
    enabled: term.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      const like = `%${term}%`;
      const [b, t] = await Promise.all([
        canBookings
          ? supabase
              .from("bookings")
              .select("id,customer_name,tour_title,travel_date,booking_reference")
              .or(
                ["customer_name", "email", "phone", "booking_reference"]
                  .map((c) => `${c}.ilike.${like}`)
                  .join(","),
              )
              .order("travel_date", { ascending: false, nullsFirst: false })
              .limit(6)
          : null,
        canTours ? supabase.from("tours").select("id,title").ilike("title", like).limit(4) : null,
      ]);
      return { bookings: b?.data ?? [], tours: t?.data ?? [] };
    },
  });

  const q = query.trim().toLowerCase();
  const pages: Hit[] = q
    ? items
        .filter((n) => `${n.label} ${n.desc} ${n.words ?? ""}`.toLowerCase().includes(q))
        .slice(0, 5)
        .map((n) => ({
          key: n.to,
          title: n.label,
          detail: n.desc,
          icon: n.icon,
          go: () => navigate({ to: n.to }),
        }))
    : [];
  const current = q.length >= 2 ? data : undefined;
  const bookings: Hit[] = (current?.bookings ?? []).map((b) => ({
    key: b.id,
    title: b.customer_name,
    detail: [
      b.travel_date
        ? new Date(`${b.travel_date}T12:00:00`).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "No date",
      b.tour_title,
      b.booking_reference,
    ]
      .filter(Boolean)
      .join(" · "),
    icon: CalendarCheck,
    go: () => navigate({ to: "/admin/bookings", search: { open: b.id } }),
  }));
  const tours: Hit[] = (current?.tours ?? []).map((t) => ({
    key: t.id,
    title: t.title,
    detail: "Edit tour",
    icon: Map,
    go: () => navigate({ to: "/admin/tours/$id", params: { id: t.id }, search: {} }),
  }));

  const sections = [
    { title: "Bookings", hits: bookings },
    { title: "Tours", hits: tours },
    { title: "Pages", hits: pages },
  ].filter((s) => s.hits.length > 0);
  const flat = sections.flatMap((s) => s.hits);
  const pick = (h?: Hit) => {
    if (!h) return;
    h.go();
    setQuery("");
    setOpen(false);
    input.current?.blur();
  };

  return (
    <div ref={box} className="relative min-w-0 flex-1 max-w-lg">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={input}
        type="search"
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open && q.length > 0}
        aria-controls="admin-search-results"
        aria-label="Search bookings, tours and pages"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, flat.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          }
          if (e.key === "Enter") pick(flat[cursor]);
        }}
        placeholder="Find a guest, booking or page"
        className="h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm"
      />
      {open && q.length > 0 && (
        <div
          id="admin-search-results"
          role="listbox"
          className="absolute inset-x-0 top-12 z-50 max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-lg max-sm:fixed max-sm:inset-x-3 max-sm:top-16"
        >
          {flat.length === 0 && (
            <p className="px-3 py-4 text-sm text-muted-foreground">
              {isFetching || term !== query.trim()
                ? "Searching…"
                : `Nothing found for “${query.trim()}”.`}
            </p>
          )}
          {sections.map((s) => (
            <div key={s.title} className="pb-1">
              <p className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">{s.title}</p>
              {s.hits.map((h) => {
                const i = flat.indexOf(h);
                return (
                  <button
                    key={h.key}
                    type="button"
                    role="option"
                    aria-selected={i === cursor}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => pick(h)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left ${i === cursor ? "bg-accent" : ""}`}
                  >
                    <h.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {h.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {h.detail}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
