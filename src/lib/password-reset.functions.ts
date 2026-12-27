import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * "Forgot your password?" on the login page. Public, so it never reveals
 * whether an account exists, and sends at most one e-mail a minute per address.
 */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        email: z.string().trim().toLowerCase().email().max(200),
        origin: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ status: "sent" | "use_platform" | "not_configured" }> => {
    const { ownAuthEmails, sendAuthLink } = await import("./auth-email.server");
    if (!ownAuthEmails()) {
      return { status: process.env["LOVABLE_API_KEY"] ? "use_platform" : "not_configured" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("email_send_log")
      .select("*", { count: "exact", head: true })
      .eq("template_name", "recovery")
      .eq("recipient_email", data.email)
      .gte("created_at", new Date(Date.now() - 60_000).toISOString());
    if (!count) {
      try {
        await sendAuthLink({ type: "recovery", email: data.email, origin: data.origin });
      } catch (e) {
        // Logged, not returned: an error only for real accounts would reveal them.
        console.error("Password reset email failed", e instanceof Error ? e.message : e);
      }
    }
    return { status: "sent" };
  });
