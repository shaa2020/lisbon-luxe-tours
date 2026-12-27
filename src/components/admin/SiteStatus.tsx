import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw, CheckCircle2, XCircle, Clock } from "lucide-react";
import { getSiteStatus, runSiteCheckNow } from "@/lib/site-status.functions";

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  return `${Math.round(m / 60)} h ago`;
}

export function SiteStatus() {
  const fetchStatus = useServerFn(getSiteStatus);
  const checkNow = useServerFn(runSiteCheckNow);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["site-status"],
    queryFn: () => fetchStatus(),
    refetchInterval: 60_000,
  });
  const m = useMutation({
    mutationFn: () => checkNow(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["site-status"] }),
  });

  const sites = q.data ?? [];

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base">Website status</h2>
        <button
          onClick={() => m.mutate()}
          disabled={m.isPending}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${m.isPending ? "animate-spin" : ""}`} /> Check now
        </button>
      </div>
      {q.isLoading ? (
        <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {sites.map((s) => {
            const l = s.latest;
            const Icon = !l ? Clock : l.ok ? CheckCircle2 : XCircle;
            const tone = !l
              ? "text-muted-foreground"
              : l.ok
                ? "text-emerald-700"
                : "text-destructive";
            return (
              <li key={s.url} className="flex items-start gap-2.5">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {new URL(s.url).host}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {!l
                      ? "Not checked yet"
                      : `${l.ok ? "Online" : `Offline: ${l.error ?? "no response"}`}, checked ${ago(l.checked_at)}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
