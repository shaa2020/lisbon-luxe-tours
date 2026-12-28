import { createFileRoute } from "@tanstack/react-router";
import { getRequestHost } from "@tanstack/react-start/server";
import { z } from "zod";

/**
 * The guest Android app talks to this one address. Every action reuses the
 * website's own functions, so prices, limits and payments can never differ.
 */
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("availability"), date: dateOnly }),
  z.object({
    action: z.literal("promo"),
    code: z.string().trim().min(1).max(40),
    amount_cents: z.number().int().min(0).max(1000000),
    guests: z.number().int().min(1).max(20),
  }),
  // Every booking field is checked by the website's own checkout.
  z.object({ action: z.literal("book"), booking: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("status"), session_id: z.string().min(5).max(200) }),
  z.object({
    action: z.literal("find"),
    reference: z.string().trim().min(6).max(64),
    email: z.string().trim().email().max(200),
  }),
]);

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Our own messages are written for guests; anything technical is replaced. */
function friendly(error: unknown) {
  if (error instanceof z.ZodError) return "Please check your details and try again.";
  // A TypeError is always a fault in the code, never something a guest can act on.
  const message = error instanceof Error && !(error instanceof TypeError) ? error.message : "";
  return message && message.length < 220 && !/[{}[\]]|supabase|violates|column|fetch failed|api key|paypal|mollie|undefined|null/i.test(message)
    ? message
    : "Something went wrong. Please try again or message us on WhatsApp.";
}

/**
 * Our own payment page, because only that one offers Google Pay next to PayPal
 * and cards. It opens on the amount the guest chose in the app.
 */
async function payPage(bookingId: string, depositPct: unknown) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { computeBookingBalance } = await import("@/lib/balance-pay.server");
  const balance = await computeBookingBalance(supabaseAdmin, bookingId);
  const pct = Number(depositPct);
  if (balance && balance.paidCents === 0 && pct > 0 && pct < 100) {
    await supabaseAdmin
      .from("bookings")
      .update({ payment_request_cents: Math.round((balance.totalCents * pct) / 100) })
      .eq("id", bookingId);
  }
  const host = getRequestHost();
  return `${/^(localhost|127\.|10\.)/.test(host) ? "http" : "https"}://${host}/booking/pay/${bookingId}`;
}

async function run(input: z.infer<typeof bodySchema>) {
  switch (input.action) {
    case "availability": {
      const { getDayAvailability } = await import("@/lib/availability.functions");
      const day = await getDayAvailability({ data: { date: input.date } });
      return { slots: day.slots };
    }
    case "promo": {
      const { checkDiscountCode } = await import("@/lib/discounts.functions");
      return checkDiscountCode({
        data: { code: input.code, amount_cents: input.amount_cents, guests: input.guests },
      });
    }
    case "book": {
      const { createCheckoutSession } = await import("@/lib/checkout.functions");
      const res = await createCheckoutSession({ data: input.booking as never });
      return {
        mode: res.mode,
        message: res.message,
        url: res.url && res.booking_id ? await payPage(res.booking_id, input.booking["deposit_pct"]) : res.url,
        booking_id: res.booking_id,
        session_id: "sessionId" in res ? res.sessionId : null,
      };
    }
    case "status": {
      const { confirmCheckout } = await import("@/lib/checkout.functions");
      const res = await confirmCheckout({ data: { session_id: input.session_id } });
      return { paid: res.paid, status: res.status };
    }
    case "find": {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { fetchBooking } = await import("@/lib/booking-changes.server");
      const b = await fetchBooking(supabaseAdmin, input.reference, input.email).catch(() => null);
      if (!b) throw new Error("We couldn't find a booking with that reference and email.");
      return {
        id: b.id,
        tour_slug: b.tour_slug,
        tour_title: b.tour_title,
        travel_date: b.travel_date,
        travel_time: b.travel_time,
        guests: b.guests,
        amount_cents: b.amount_total,
        status: b.status,
        payment_status: b.payment_status,
        pickup: b.pickup_type === "hotel" ? b.pickup_address || b.pickup_place_name : b.meetup_point_name,
        pickup_address: b.pickup_type === "hotel" ? b.pickup_address : b.meetup_point_address,
      };
    }
  }
}

export const Route = createFileRoute("/api/public/app")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        if (raw.length > 20000) return reply({ ok: false, error: "Too much data." }, 413);
        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          return reply({ ok: false, error: "Please check your details and try again." }, 400);
        }
        const parsed = bodySchema.safeParse(json);
        if (!parsed.success) {
          return reply({ ok: false, error: "Please check your details and try again." }, 400);
        }
        try {
          return reply({ ok: true, data: await run(parsed.data) });
        } catch (error) {
          console.error(`[app] ${parsed.data.action}`, error);
          return reply({ ok: false, error: friendly(error) }, 422);
        }
      },
    },
  },
});
