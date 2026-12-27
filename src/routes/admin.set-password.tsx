import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAdminTheme } from "@/lib/admin-theme";
import { useSiteBrand } from "@/lib/brand";

export const Route = createFileRoute("/admin/set-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set your password — Tuk Tuk 24 Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SetPasswordPage,
});

function SetPasswordPage() {
  useAdminTheme();
  const { brandName } = useSiteBrand();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    const check = async () => {
      // Invite / recovery links deliver the session either in the URL hash
      // (implicit flow) or via a ?code= exchange (PKCE flow).
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      if (code) {
        try {
          await supabase.auth.exchangeCodeForSession(code);
        } catch {
          /* handled by the session check below */
        }
      }
      // Links we e-mail ourselves carry a one-time token instead.
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type");
      if (tokenHash && (type === "recovery" || type === "invite")) {
        window.history.replaceState(null, "", url.pathname);
        await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      setHasSession(Boolean(data.session));
      setReady(true);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) {
        setHasSession(true);
        setReady(true);
      }
    });

    void check();
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password saved — you're signed in.");
    navigate({ to: "/admin" });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 sm:p-8">
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Back to site
        </Link>
        <h1 className="admin-title mb-1 mt-4">Choose your password</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Set the password you'll use for the {brandName} admin panel.
        </p>

        {!ready ? (
          <p className="text-sm text-muted-foreground">Checking your link…</p>
        ) : !hasSession ? (
          <div className="space-y-4">
            <div className="text-xs rounded-lg border border-destructive/30 bg-destructive/10 text-destructive p-3">
              This link is invalid or has already been used. Invitation and reset links can only be
              opened once, and expire after a while.
            </div>
            <Link
              to="/admin/login"
              search={{ redirect: "/admin" }}
              className="flex w-full items-center justify-center rounded-lg bg-primary text-primary-foreground h-11 px-4 text-sm font-semibold hover:bg-primary/90"
            >
              Request a new link
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground">New password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background h-11 px-3 text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Repeat password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background h-11 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-primary text-primary-foreground h-11 px-4 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save password & continue"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
