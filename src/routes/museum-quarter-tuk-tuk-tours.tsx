import { createFileRoute } from "@tanstack/react-router";
import { LandingPage, faqJsonLd, type LandingFaq } from "@/components/site/LandingPage";
import { SITE_URL } from "@/config/site";

const URL = `${SITE_URL}/museum-quarter-tuk-tuk-tours`;

const FAQS: LandingFaq[] = [
  {
    q: "Are museum tickets included?",
    a: "No. Museum tickets are bought separately and directly from the museum. We plan the tour around your entry time.",
  },
  {
    q: "Can you drop us at the museum and pick us up afterwards?",
    a: "Yes. Tell us your timed-entry slot when you book and we will plan the route so you arrive on time; a pick-up afterwards can be arranged.",
  },
  {
    q: "How much does a Museum Quarter tour cost?",
    a: "Prices are per person with a minimum of 2 guests, and every tour on this page shows its own rate before you book.",
  },
  {
    q: "Do you pick up from hotels?",
    a: "Yes. Hotel or apartment pick-up in central Amsterdam can be added at checkout.",
  },
];

export const Route = createFileRoute("/museum-quarter-tuk-tuk-tours")({
  head: () => ({
    meta: [
      { title: "Museum Quarter Tuk Tuk Tours — Rijksmuseum, Van Gogh & Vondelpark | TukTuk24" },
      {
        name: "description",
        content:
          "Private tuk tuk tours of Amsterdam's Museum Quarter: the Rijksmuseum, Van Gogh Museum, Museumplein, Vondelpark and the Golden Bend. Local drivers, hotel pick-up.",
      },
      { property: "og:title", content: "Museum Quarter Tuk Tuk Tours in Amsterdam | TukTuk24" },
      {
        property: "og:description",
        content:
          "Rijksmuseum, Van Gogh Museum, Vondelpark and the Golden Bend — by private electric tuk-tuk.",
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
            { "@type": "ListItem", position: 2, name: "Museum Quarter tuk tuk tours", item: URL },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <LandingPage
      id="lp_museum_quarter"
      eyebrow="Museum Quarter"
      h1="Museum Quarter Tuk Tuk Tours in Amsterdam"
      intro="Museumplein brings the Rijksmuseum, the Van Gogh Museum and the Stedelijk together on one lawn, a short ride from Vondelpark and the grand mansions of the Golden Bend. A private tuk-tuk connects them in one easy loop — and gets you to your museum slot on time."
      whatsappMessage="Hi Tuk Tuk 24! I'd like a private tuk-tuk tour of the Museum Quarter — what's available?"
      bullets={[
        "Rijksmuseum & Van Gogh Museum",
        "Vondelpark & the Golden Bend",
        "Private — your group only",
        "Drop-off for your museum slot",
      ]}
      filterTours={(t) =>
        /museum|rijks|van gogh|vondel|city|highlights|grand/i.test(
          `${t.title} ${t.category} ${t.tagline}`,
        )
      }
      toursHeading="Tours that cover the Museum Quarter"
      toursSubheading="Routes that pass Museumplein, Vondelpark and the Golden Bend. Prices are per person with a minimum of 2 guests."
      sections={[
        {
          title: "What you see",
          body: "The loop runs past the Rijksmuseum's passage, across Museumplein to the Van Gogh Museum and the Stedelijk, along the edge of Vondelpark, and back towards the canal belt via the Golden Bend on the Herengracht — the stretch where the richest merchants of the 1600s built their double-width houses.",
        },
        {
          title: "Museum tickets",
          body: "Museum entry is not included and most museums here sell timed tickets that sell out. Book your slot directly with the museum, tell us the time, and we plan the ride to drop you at the door with a few minutes to spare.",
        },
        {
          title: "Combining it with the canals",
          body: "Most guests pair the Museum Quarter with the canal belt and the Jordaan on a two- or three-hour tour. Your driver can also wait while you visit, or come back for you afterwards.",
        },
      ]}
      faqs={FAQS}
    />
  ),
});
