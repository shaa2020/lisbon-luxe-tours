import { createFileRoute } from "@tanstack/react-router";
import { LandingPage, faqJsonLd, type LandingFaq } from "@/components/site/LandingPage";
import { SITE_URL } from "@/config/site";

const URL = `${SITE_URL}/amsterdam-private-tours`;

const FAQS: LandingFaq[] = [
  {
    q: "What does 'private tour' mean?",
    a: "The tuk-tuk and the driver are yours alone. No strangers, no fixed group departure — the route and the pace are set by you and your driver on the day.",
  },
  {
    q: "Which neighbourhoods do you cover?",
    a: "The canal ring, the Jordaan, the Nine Streets, the Museum Quarter, De Pijp, the Amstel and the eastern docklands. Some streets in the medieval centre are closed to motor vehicles, so your driver drops you off for short walks there.",
  },
  {
    q: "How many people fit in one tuk-tuk?",
    a: "Up to six adults. Larger groups travel in a convoy of two or three tuk-tuks with drivers who stay together.",
  },
  {
    q: "What if it rains?",
    a: "Tours run in light rain — the tuk-tuk has a roof and rain covers, and we carry ponchos. In storms we will reschedule or refund you.",
  },
];

export const Route = createFileRoute("/amsterdam-private-tours")({
  head: () => ({
    meta: [
      { title: "Amsterdam Private Tours by Tuk-Tuk — Canals, Jordaan & Museum Quarter" },
      {
        name: "description",
        content:
          "Private tuk-tuk tours of Amsterdam: the UNESCO canal ring, the Jordaan, the Museum Quarter, De Pijp and the waterfront. Your group only, local drivers, hotel pick-up.",
      },
      { property: "og:title", content: "Amsterdam Private Tuk-Tuk Tours | TukTuk24" },
      {
        property: "og:description",
        content:
          "The canal ring, the Jordaan and the Museum Quarter — private, with a local driver.",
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
            { "@type": "ListItem", position: 2, name: "Amsterdam private tours", item: URL },
          ],
        }),
      },
    ],
  }),
  component: () => (
    <LandingPage
      id="lp_amsterdam_private"
      eyebrow="Private tours"
      h1="Private Amsterdam Tours by Tuk-Tuk"
      intro="Your own electric tuk-tuk and a local driver who knows which bridge gives the best canal view and which street to skip on a Saturday. No strangers, no fixed departure — the route and the pace are yours."
      whatsappMessage="Hi Tuk Tuk 24! I'd like a private tuk-tuk tour of Amsterdam — what's available?"
      bullets={[
        "Canal ring & Jordaan",
        "Museum Quarter & De Pijp",
        "Private — your group only",
        "Hotel pick-up available",
      ]}
      filterTours={(t) => /./i.test(`${t.title} ${t.category} ${t.tagline}`)}
      toursHeading="Private Amsterdam tours"
      toursSubheading="Every tour is private to your group. Prices are per person with a minimum of 2 guests."
      sections={[
        {
          title: "Why go private",
          body: "A private tour means the vehicle and the driver are yours. Stop for a photo on the Magere Brug, a coffee in De Pijp or a look inside a church — the plan bends around you, not around a group of strangers.",
        },
        {
          title: "What a typical tour covers",
          body: "Most routes take in the UNESCO canal ring (Herengracht, Keizersgracht, Prinsengracht), the Jordaan, the Nine Streets, the Museum Quarter and the Amstel, with the old harbour and the IJ waterfront on longer tours.",
        },
      ]}
      faqs={FAQS}
    />
  ),
});
