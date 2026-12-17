import { createFileRoute } from "@tanstack/react-router";
import { LandingPage, faqJsonLd, type LandingFaq } from "@/components/site/LandingPage";
import { SITE_URL } from "@/config/site";

const URL = `${SITE_URL}/jordaan-tuk-tuk-tours`;

const FAQS: LandingFaq[] = [
  {
    q: "Why see the Jordaan by tuk-tuk instead of by bike?",
    a: "You get to look at the canals instead of watching the bike lane. Your driver knows the one-way streets and bridges, tells you the history as you ride, and stops wherever you want a photo.",
  },
  {
    q: "Do you stop at the Anne Frank House?",
    a: "We pass right by it on the Prinsengracht and can drop you off for your timed entry. Tickets must be booked in advance directly with the museum and are not included.",
  },
  {
    q: "Can we get out and walk around?",
    a: "Yes. The tour is private, so you decide where to stop, how long to stay and whether to add a coffee, a slice of apple pie or a canal-side drink.",
  },
  {
    q: "How much does a Jordaan tuk-tuk tour cost?",
    a: "Prices are per person with a minimum of 2 guests, and every tour on this page shows its own rate before you book. Nothing is added at checkout except hotel pick-up if you choose it.",
  },
  {
    q: "Do you pick up from hotels?",
    a: "Yes. Hotel or apartment pick-up in central Amsterdam can be added at checkout, and we drop you back where you started.",
  },
];

export const Route = createFileRoute("/jordaan-tuk-tuk-tours")({
  head: () => ({
    meta: [
      {
        title:
          "Jordaan Tuk Tuk Tours — Private Rides Through Amsterdam's Prettiest Quarter | TukTuk24",
      },
      {
        name: "description",
        content:
          "Private Jordaan tuk tuk tours in Amsterdam: the Prinsengracht and Bloemgracht, hidden hofjes, the Westerkerk and Noordermarkt. Local drivers, hotel pick-up.",
      },
      { property: "og:title", content: "Jordaan Tuk Tuk Tours in Amsterdam | TukTuk24" },
      {
        property: "og:description",
        content:
          "Canals, gabled houses, hidden courtyards and markets — the Jordaan by private electric tuk-tuk with a local driver.",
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
            { "@type": "ListItem", position: 2, name: "Jordaan tuk tuk tours", item: URL },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <LandingPage
      id="lp_jordaan"
      eyebrow="Jordaan"
      h1="Jordaan Tuk Tuk Tours in Amsterdam"
      intro="Built in the 1600s for the workers who served the Golden Age canal houses, the Jordaan is now Amsterdam's most photogenic neighbourhood — small canals, leaning facades, hidden almshouse courtyards and Saturday markets. A private tuk-tuk links it all up without the bike-traffic stress."
      whatsappMessage="Hi Tuk Tuk 24! I'd like a private tuk-tuk tour of the Jordaan — what's available?"
      bullets={[
        "Prinsengracht, Bloemgracht & Brouwersgracht",
        "Westerkerk & Anne Frank House area",
        "Private — your group only",
        "Hotel pick-up available",
      ]}
      filterTours={(t) =>
        /jordaan|canal|city|highlights|historic|old town/i.test(
          `${t.title} ${t.category} ${t.tagline}`,
        )
      }
      toursHeading="Tours that cover the Jordaan"
      toursSubheading="Every route below passes through the Jordaan and the western canal belt. Prices are per person with a minimum of 2 guests."
      sections={[
        {
          title: "What you see in the Jordaan",
          body: "The ride follows the Prinsengracht past the Westerkerk tower and the Anne Frank House, then turns into the narrow side canals — Bloemgracht, Egelantiersgracht, Brouwersgracht — lined with 17th-century gables and houseboats. Your driver points out the hofjes, quiet almshouse courtyards hidden behind ordinary doors, and the Noordermarkt and Lindengracht markets on Saturdays.",
        },
        {
          title: "Why a private tuk-tuk works here",
          body: "Amsterdam's centre belongs to bikes, and visitors on rental bikes are the most stressed people on the road. In a tuk-tuk your local driver handles the traffic while you look up at the houses, and the open sides make it easy to photograph as you go. Because the tour is private, you decide where to stop for apple pie or a canal-side drink.",
        },
        {
          title: "Practical information",
          body: "Jordaan routes usually take one to two hours and start from a central meeting point; hotel pick-up in central Amsterdam can be added at checkout. Rain is part of life here — the tuk-tuk has a roof and rain covers, and we carry ponchos for the stops.",
        },
        {
          title: "Best time to go",
          body: "Weekday mornings are calm and the light on the Bloemgracht is soft. Saturday adds the markets but more people; late afternoon brings the canal-side terraces to life. Your driver adjusts the order of stops to keep ahead of the crowds.",
        },
      ]}
      faqs={FAQS}
    />
  ),
});
