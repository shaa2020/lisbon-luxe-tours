import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, RefreshCw, Smartphone } from "lucide-react";

/** Version code of the installed Android app, sent in its start address since version 1.2. */
const KEY = "tt24-app-version";
const FIRST_IN_CHROME = 2; // 1.1 did not send its version yet.

/** Runs once, before a redirect to the login page can drop the address. */
function readInstalled(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const q = new URLSearchParams(window.location.search);
    if (
      q.get("source") === "android" ||
      document.referrer.startsWith("android-app://com.tuktuk24.admin")
    ) {
      // Icon shortcuts and tapped alerts carry no version: keep the one known before.
      const code = String(
        Number(q.get("v")) || Number(localStorage.getItem(KEY)) || FIRST_IN_CHROME,
      );
      sessionStorage.setItem(KEY, code);
      localStorage.setItem(KEY, code);
    }
    // Opened from an alert: no start address, but the window is an app window.
    const inApp = window.matchMedia("(display-mode: standalone)").matches;
    return (
      Number(sessionStorage.getItem(KEY) ?? (inApp ? localStorage.getItem(KEY) : null)) || null
    );
  } catch {
    return null;
  }
}
/** Null outside the Android app. */
export const installed = readInstalled();

type Version = { code: number; name: string; file: string };

function useNewest() {
  return useQuery({
    queryKey: ["app-version"],
    queryFn: async (): Promise<Version> => {
      const r = await fetch("/app/version.json", { cache: "no-store" });
      if (!r.ok) throw new Error("Could not check for updates. Try again later.");
      return r.json();
    },
    enabled: installed !== null,
    staleTime: 60 * 60_000,
    retry: false,
  });
}

/** Dashboard card, only inside the Android app and only when a newer version exists. */
export function AppUpdateCard() {
  const { data } = useNewest();
  const [started, setStarted] = useState(false);
  if (!installed || !data || data.code <= installed) return null;
  return (
    <div className="mb-6 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-4">
        <Smartphone className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-sm font-semibold">New app version: {data.name}</p>
          <p className="text-sm text-muted-foreground">
            It installs over this one. You stay signed in.
          </p>
        </div>
        <a
          href={data.file}
          download="TukTuk24.apk"
          onClick={() => setStarted(true)}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Download className="h-4 w-4" /> {started ? "Download again" : "Update app"}
        </a>
      </div>
      {started && (
        <ol className="mt-4 list-decimal space-y-1 border-t border-border pl-5 pt-3 text-sm">
          <li>When the download finishes, press Open.</li>
          <li>If Android asks, allow installing from Chrome.</li>
          <li>Press Update, then open TukTuk24 again.</li>
        </ol>
      )}
    </div>
  );
}

/** Menu entry inside the Android app: shows the version and looks for a newer one. */
export function AppUpdateMenuItem({ onUpdate }: { onUpdate: () => void }) {
  const newest = useNewest();
  if (!installed) return null;
  const available = newest.data && newest.data.code > installed;
  const check = async () => {
    const r = await newest.refetch();
    if (r.error) return void toast.error(r.error.message);
    if (r.data && r.data.code > installed) return onUpdate();
    toast.success("You have the newest version.");
    // The screens themselves come from the website; loading again brings the latest.
    setTimeout(() => window.location.reload(), 900);
  };
  return (
    <button
      onClick={check}
      disabled={newest.isFetching}
      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-accent disabled:opacity-60"
    >
      <RefreshCw className={`h-4 w-4 ${newest.isFetching ? "animate-spin" : ""}`} />
      <span>
        {available ? `Update app to ${newest.data.name}` : "Check for updates"}
        {!available && newest.data?.code === installed && (
          <span className="block text-xs text-muted-foreground">Version {newest.data.name}</span>
        )}
      </span>
    </button>
  );
}
