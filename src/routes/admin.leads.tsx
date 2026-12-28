import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { AdminShell, AdminPageHeader, AdminCard } from "@/components/admin/AdminShell";
import {
  listLeads,
  updateLeadStatus,
} from "@/lib/leads.functions";

export const Route = createFileRoute("/admin/leads")({
  head: () => ({ meta: [{ title: "Leads · Admin" }] }),
  component: () => (
    <AdminShell requires="bookings.view">
      <LeadsBody />
    </AdminShell>
  ),
});

const STATUSES = ["new", "contacted", "qualified", "won", "lost"] as const;

function when(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "—";
}

function LeadsBody() {
  const qc = useQueryClient();
  const fetchLeads = useServerFn(listLeads);
  const setStatus = useServerFn(updateLeadStatus);

  const leads = useQuery({ queryKey: ["admin-leads"], queryFn: () => fetchLeads({}) });

  const statusM = useMutation({
    mutationFn: (v: { id: string; status: (typeof STATUSES)[number] }) => setStatus({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-leads"] });
      toast.success("Lead updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <AdminPageHeader
        title="Leads"
        description="Guests who asked about a tour. Their WhatsApp and email chats are in the Inbox."
      />

      <AdminCard className="mb-6">
        <div className="p-5">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4" /> Leads ({leads.data?.length ?? 0})
          </h3>
          {leads.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (leads.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No leads yet.</p>
          ) : (
            <div className="space-y-3">
              {(leads.data ?? []).map((l) => (
                <div key={l.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{l.name || "Unnamed guest"}</p>
                      <p className="text-xs text-muted-foreground">
                        {[l.phone, l.email, l.language?.toUpperCase()].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[
                          l.tour_slug ? `Tour: ${l.tour_slug}` : null,
                          l.preferred_date ? `Date: ${l.preferred_date}` : null,
                          l.preferred_time ? `Time: ${l.preferred_time}` : null,
                          l.number_of_people ? `${l.number_of_people} guests` : null,
                          `Source: ${l.source}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {l.message && <p className="mt-2 text-sm">{l.message}</p>}
                      <p className="mt-1 text-xs text-muted-foreground">{when(l.created_at)}</p>
                    </div>
                    <select
                      value={l.status}
                      onChange={(e) =>
                        statusM.mutate({ id: l.id, status: e.target.value as (typeof STATUSES)[number] })
                      }
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </AdminCard>
    </>
  );
}
