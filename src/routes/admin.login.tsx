import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useAdminTheme } from "@/lib/admin-theme";
import { useSiteBrand } from "@/lib/brand";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { requestPasswordReset } from "@/lib/password-reset.functions";

export const Route = createFileRoute("/admin/login")({
  validateSearch: (s) => ({ redirect: (s.redirect as string) || "/admin" }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { user, isAdmin, loading, signIn } = useAuth();
  useAdminTheme();
  const { brandName } = useSiteBrand();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const sendReset = async () => {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      toast.error("Enter your full email address first, e.g. name@gmail.com.");
      return;
    }
    setResetting(true);
    try {
      const { status } = await requestPasswordReset({
        data: { email: address, origin: window.location.origin },
      });
      if (status === "not_configured") {
        toast.error("Reset emails aren't connected on this site yet.");
        return;
      }
      if (status === "use_platform") {
        const { error } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/admin/set-password`,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
      }
    } catch {
      toast.error("Could not send the reset link. Please try again.");
      return;
    } finally {
      setResetting(false);
    }
    setResetSent(true);
    toast.success("If that account exists, a reset link is on its way.");
  };

  useEffect(() => {
    if (!loading && user && isAdmin) {
      const target = redirect || "/admin";
      // Keep query strings (e.g. the app-connection consent link) intact.
      if (target.startsWith("/") && !target.startsWith("//") && target.includes("?")) {
        window.location.href = target;
        return;
      }
      navigate({ to: target });
    }
  }, [loading, user, isAdmin, navigate, redirect]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await signIn(email, password);
    setBusy(false);
    if (error) toast.error(error);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 sm:p-8">
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          Back to website
        </Link>
        <h1 className="admin-title mb-1 mt-4">{brandName} admin</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Sign in to manage bookings, tours and guests.
        </p>

        {user && !isAdmin && (
          <div className="mb-4 text-xs rounded-lg border border-destructive/30 bg-destructive/10 text-destructive p-3">
            Signed in as {user.email}, but this account is not an admin.
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background h-11 px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium text-foreground">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background h-11 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-primary text-primary-foreground h-11 px-4 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            {busy ? "Please wait…" : "Sign in"}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={sendReset}
            disabled={resetting}
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-50"
          >
            {resetting ? "Sending…" : "Forgot your password?"}
          </button>
          {resetSent && (
            <p className="mt-2 text-sm text-muted-foreground">
              If {email} has an account, a reset link is on its way. It expires soon, so check your
              spam folder too.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
