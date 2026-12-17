import { createFileRoute } from "@tanstack/react-router";
import { LandingPage, faqJsonLd, type LandingFaq } from "@/components/site/LandingPage";
import { SITE_URL } from "@/config/site";

const URL = `${SITE_URL}/amsterdam-cruise-port-tours`;

const FAQS: LandingFaq[] = [
  {
    q: "Do you pick up at the Amsterdam cruise terminal?",
    a: "Yes. We meet you outside Passenger Terminal Amsterdam with a sign showing your name. Tell us your ship and docking time when you book.",
  },
  {
    q: "My ship docks at IJmuiden — can you still help?",
    a: "Yes, but IJmuiden is about 30 km from the city, so we use a larger vehicle for the transfer. Contact us with your ship and date.",
  },
  {
    q: "Will I get back to my ship on time?",
    a: "Always. We plan the tour around your all-aboard time, keep a buffer and drop you back at the terminal.",
  },
  {
    q: "What if my ship arrives late?",
    a: "We follow your ship's actual arrival and adjust the start. If the port call is cancelled by the cruise line, you are not charged.",
  },
];

export const Route = createFileRoute("/amsterdam-cruise-port-tours")({
  head: () => ({
    meta: [
      { title: "Amsterdam Cruise Port Tours — Private Tuk Tuk Shore Excursions | TukTuk24" },
      {
        name: "description",
        content:
          "Private shore excursions from Passenger Terminal Amsterdam: the canal ring, the Jordaan and the Museum Quarter by tuk-tuk, with pick-up at the terminal and a guaranteed return before all-aboard.",
      },
      { property: "og:title", content: "Amsterdam Cruise Port Tours by Tuk Tuk | TukTuk24" },
      {
        property: "og:description",
        content:
          "Pick-up at Passenger Terminal Amsterdam, the canals and the Jordaan, back on board with time to spare.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: URL },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(faqJsonLd(FAQS)) },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Amsterdam cruise port tours", item: URL },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <LandingPage
      id="lp_cruise_port"
      eyebrow="Cruise port"
      h1="Amsterdam Cruise Port Tours by Tuk Tuk"
      intro="Passenger Terminal Amsterdam sits on the IJ a short walk from Centraal Station — the canals start almost at the gangway. We meet you at the terminal, show you the city in the hours you have, and get you back on board with room to spare."
      whatsappMessage="Hi Tuk Tuk 24! My ship docks in Amsterdam and I'd like a private tuk-tuk shore excursion — what's available?"
      bullets={[
        "Pick-up at the terminal",
        "Back before all-aboard, guaranteed",
        "Private — your group only",
        "Book direct, no agency fee",
      ]}
      filterTours={(t) =>
        /city|canal|jordaan|highlights|historic|museum|2 hour|3 hour/i.test(
          `${t.title} ${t.category} ${t.tagline}`,
        )
      }
      toursHeading="Shore excursions that fit a port day"
      toursSubheading="Short, private routes built for cruise passengers. Prices are per person with a minimum of 2 guests."
      sections={[
        {
          title: "Where we meet you",
          body: "Most ships dock at Passenger Terminal Amsterdam (PTA) on the Piet Heinkade. Your driver waits outside the terminal with a sign showing your name. Some ships dock at IJmuiden instead — tell us your ship and we will confirm the meeting point.",
        },
        {
          title: "What you can see in two to four hours",
          body: "Two hours covers the canal ring and the Jordaan. Three hours adds the Museum Quarter or De Pijp. Four hours or more gives time to stop for a museum or a canal-side lunch.",
        },
        {
          title: "Getting back to the ship on time",
          body: "Your all-aboard time is the fixed point of the plan. We work backwards from it, keep a safety buffer and return you to the terminal door. If your ship arrives late, we shift the start instead of cutting the tour short.",
        },
      ]}
      faqs={FAQS}
    />
  ),
});
