import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, BellOff, Send, Loader2 } from "lucide-react";
import { installed } from "@/components/admin/AppUpdate";
import {
  FIRST_WITH_ALERTS,
  appAlertsEndpoint,
  rememberAppAlerts,
  takeAppAnswer,
  turnOffAppAlerts,
  turnOnAppAlerts,
} from "@/lib/app-alerts";
import {
  getPushPublicKey,
  savePushDevice,
  removePushDevice,
  sendTestPush,
} from "@/lib/push.functions";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function bufToBase64Url(buf: ArrayBuffer | null) {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** False when this device was paired with an older key: such alerts never arrive. */
function usesKey(sub: PushSubscription, key: string) {
  const used = sub.options.applicationServerKey;
  return !used || bufToBase64Url(used) === key.replace(/=+$/, "");
}

type State = "loading" | "unsupported" | "blocked" | "off" | "on";

/** The Android app shows its own alerts; browsers and older app versions use web alerts. */
const inApp = installed !== null && installed >= FIRST_WITH_ALERTS;
const CHANGED = "tt24-alerts-changed";

/** Ends the alerts that came through Chrome, so nothing arrives twice. */
async function endChromeAlerts(remove: (endpoint: string) => Promise<unknown>) {
  const reg = await navigator.serviceWorker?.getRegistration("/sw-admin.js");
  const sub = await reg?.pushManager?.getSubscription();
  if (!sub) return;
  await remove(sub.endpoint);
  await sub.unsubscribe();
}

/** Saves the push address the Android app sent back. Placed once, for signed-in staff. */
export function AppAlertsLink() {
  const save = useServerFn(savePushDevice);
  const remove = useServerFn(removePushDevice);
  useEffect(() => {
    const a = takeAppAnswer();
    if (!a) return;
    (async () => {
      if (!a.e || !a.p || !a.a) {
        toast.error(
          a.f === "blocked"
            ? "Alerts are blocked. In your phone settings, open Apps, TukTuk24, Notifications, and allow them."
            : "The app could not turn on alerts. Check your internet connection and try again.",
          { duration: 10_000 },
        );
        return;
      }
      const before = appAlertsEndpoint();
      await save({
        data: {
          endpoint: a.e,
          p256dh: a.p,
          auth: a.a,
          user_agent: navigator.userAgent.slice(0, 380),
          label: "TukTuk24 app",
        },
      });
      rememberAppAlerts(a.e);
      window.dispatchEvent(new Event(CHANGED));
      if (!before) toast.success("Alerts are on. They now come from the TukTuk24 app.");
      if (before && before !== a.e)
        await remove({ data: { endpoint: before } }).catch(() => undefined);
      await endChromeAlerts((endpoint) => remove({ data: { endpoint } })).catch(() => undefined);
    })().catch((e) => toast.error(e instanceof Error ? e.message : "Could not turn on alerts."));
  }, [save, remove]);
  return null;
}

/**
 * Pairs this phone / computer for real lock-screen alerts (new bookings,
 * payments, messages). Uses a dedicated messaging service worker — no page caching.
 * `prompt` shows a card only while alerts are off, for the dashboard.
 */
export function PushNotifications({
  compact = false,
  prompt = false,
}: {
  compact?: boolean;
  prompt?: boolean;
}) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  const fetchKey = useServerFn(getPushPublicKey);
  const save = useServerFn(savePushDevice);
  const remove = useServerFn(removePushDevice);
  const test = useServerFn(sendTestPush);

  const supported =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  useEffect(() => {
    let cancelled = false;
    if (inApp) {
      const check = () => setState(appAlertsEndpoint() ? "on" : "off");
      check();
      window.addEventListener(CHANGED, check);
      return () => window.removeEventListener(CHANGED, check);
    }
    (async () => {
      if (!supported) {
        setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("blocked");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw-admin.js");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        const key = sub ? (await fetchKey({})).key : null;
        if (!cancelled) setState(sub && (!key || usesKey(sub, key)) ? "on" : "off");
      } catch {
        if (!cancelled) setState("off");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supported, fetchKey]);

  const enable = useCallback(async () => {
    if (inApp) return turnOnAppAlerts();
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        toast.error("Notifications were not allowed on this device.");
        return;
      }

      const { key } = await fetchKey({});
      if (!key) {
        toast.error("Notifications are not configured yet.");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw-admin.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      let existing = await reg.pushManager.getSubscription();
      if (existing && !usesKey(existing, key)) {
        await remove({ data: { endpoint: existing.endpoint } }).catch(() => undefined);
        await existing.unsubscribe();
        existing = null;
      }
      const sub =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        }));

      await save({
        data: {
          endpoint: sub.endpoint,
          p256dh: bufToBase64Url(sub.getKey("p256dh")),
          auth: bufToBase64Url(sub.getKey("auth")),
          user_agent: navigator.userAgent.slice(0, 380),
          label: /iPhone|iPad|Android/i.test(navigator.userAgent) ? "Phone" : "Computer",
        },
      });

      setState("on");
      toast.success("Alerts are on for this device.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not turn on alerts.");
    } finally {
      setBusy(false);
    }
  }, [fetchKey, save, remove]);

  const disable = useCallback(async () => {
    const own = inApp ? appAlertsEndpoint() : null;
    if (own) {
      turnOffAppAlerts();
      setState("off");
      await remove({ data: { endpoint: own } }).catch(() => undefined);
      return;
    }
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw-admin.js");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await remove({ data: { endpoint: sub.endpoint } });
        await sub.unsubscribe();
      }
      setState("off");
      toast.success("Alerts are off for this device.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not turn off alerts.");
    } finally {
      setBusy(false);
    }
  }, [remove]);

  const runTest = useCallback(async () => {
    setTesting(true);
    try {
      const res = await test({});
      if (res.sent > 0) toast.success("Test alert sent — check your device.");
      else toast.error("No alert could be delivered. Try turning alerts off and on again.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test failed.");
    } finally {
      setTesting(false);
    }
  }, [test]);

  if (state === "loading") return null;

  if (prompt) {
    if (state !== "off") return null;
    return (
      <div className="mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
        <Bell className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-sm font-semibold">Get alerts on this device</p>
          <p className="text-sm text-muted-foreground">
            New bookings, payments and messages, even when the app is closed.
          </p>
        </div>
        <button
          onClick={enable}
          disabled={busy}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Turn on alerts
        </button>
      </div>
    );
  }

  if (state === "unsupported") {
    return (
      <p className="text-xs text-muted-foreground">
        This browser cannot show alerts. On iPhone, add the admin app to your Home Screen first.
      </p>
    );
  }

  if (state === "blocked") {
    return (
      <p className="text-xs text-muted-foreground">
        Alerts are blocked on this device. In your phone settings, open Apps, TukTuk24 (or Chrome),
        and allow notifications. Then open the app again.
      </p>
    );
  }

  const on = state === "on";

  return (
    <div
      className={compact ? "space-y-2" : "rounded-xl border border-border bg-card p-4 space-y-3"}
    >
      {!compact && (
        <div>
          <h3 className="text-sm font-semibold">Alerts on this device</h3>
          <p className="text-xs text-muted-foreground">
            Get a buzz on your lock screen for new bookings, payments and messages, even when the
            app is closed.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={on ? disable : enable}
          disabled={busy}
          className={`inline-flex items-center gap-2 rounded-lg min-h-10 px-3 text-sm font-semibold disabled:opacity-50 ${
            on
              ? "border border-border hover:bg-accent"
              : "bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : on ? (
            <BellOff className="w-3.5 h-3.5" />
          ) : (
            <Bell className="w-3.5 h-3.5" />
          )}
          {on ? "Turn off alerts" : "Turn on alerts"}
        </button>

        {on && (
          <button
            onClick={runTest}
            disabled={testing}
            className="inline-flex items-center gap-2 rounded-lg border border-border min-h-10 px-3 text-sm font-semibold hover:bg-accent disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            Send test
          </button>
        )}
      </div>

      {compact && (
        <p className="text-xs text-muted-foreground">
          {on
            ? "This device buzzes for new bookings, payments and messages."
            : "Get alerts even when the app is closed."}
        </p>
      )}
    </div>
  );
}
