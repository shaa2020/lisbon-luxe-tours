import { fillTemplate, type GuestTemplate } from "@/lib/guest-messages";

/** Useful before a guest has a booking. More can be added under WhatsApp messages. */
const STARTERS = [
  {
    label: "Ask for the details",
    body: "Hi {guest_name}, thank you for your message! Which day would you like to go, at what time, and how many people are you? If you tell us your hotel, we can check pickup too.",
  },
  {
    label: "Tours and prices",
    body: "Hi {guest_name}, here are all our private tours with prices and free times: https://tuktuk24lisbon.com/tours. Tell me which one you like and I can help you book.",
  },
  {
    label: "Cancellation",
    body: "Hi {guest_name}, you can cancel for free up to 24 hours before your tour. You can also ask us for another day or time.",
  },
];

const NEEDS_BOOKING = /\{(?!guest_name\}|review_link\})\w+\}/;

/** Ready-written messages that make sense for this guest, already filled in. */
export function quickReplies(
  templates: GuestTemplate[],
  guestName: string,
  booking: Record<string, unknown> | null,
): { label: string; text: string }[] {
  const fill = (body: string) =>
    // An email address or phone number is not a first name.
    fillTemplate(
      body,
      booking ?? { customer_name: /[@+\d]/.test(guestName) ? "" : guestName },
      null,
    );
  const english = templates.filter((t) => t.active && t.language === "en");
  return [
    ...STARTERS.map((s) => ({ label: s.label, text: fill(s.body) })),
    ...english
      // Messages naming the guide are sent from the booking, where the guide is known.
      .filter((t) => !/\{(guide_\w+|balance_\w+)\}/.test(t.body))
      .filter((t) => booking || !NEEDS_BOOKING.test(t.body))
      .map((t) => ({ label: t.label, text: fill(t.body) })),
  ];
}
