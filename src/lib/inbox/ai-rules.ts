/** Checks around the inbox assistant that do not depend on the language model. */

export const AI_NAME = "AI assistant";
export type AiMode = "off" | "drafts" | "auto";
export type AiAnswer = {
  action: "reply" | "human";
  reason: string;
  reply: string;
  language: string;
};

/** Money back, danger, law or health: always for a person, whatever the model thinks. */
const SERIOUS =
  /\b(refund|money back|charge ?back|lawyer|attorney|lawsuit|police|accident|injur(y|ed)|hospital|complain(t|ing)?|scam|fraud|stolen|reembols\w+|devolu\w+|denuncia|abogad[oa]|advogad[oa]|acidente|accidente|polic[ií]a|queixa|reclama\w+|rembours\w+|avocat|plainte|rimborso|anwalt|erstattung|beschwerde)\b/i;
const HEALTH =
  /\b(wheel ?chair|disab(led|ility)|pregnan(t|cy)|surgery|allerg\w+|cadeira de rodas|gr[aá]vida|silla de ruedas|embarazada|fauteuil roulant|enceinte|rollstuhl|schwanger|sedia a rotelle|incinta)\b/i;
export const isSerious = (text: string) => SERIOUS.test(text) || HEALTH.test(text);

export function parseAnswer(raw: string): AiAnswer | null {
  const from = raw.indexOf("{");
  const to = raw.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try {
    const o = JSON.parse(raw.slice(from, to + 1)) as Record<string, unknown>;
    if (o["action"] !== "reply" && o["action"] !== "human") return null;
    return {
      action: o["action"],
      reason: String(o["reason"] ?? "").slice(0, 300),
      reply: String(o["reply"] ?? "").trim(),
      language: String(o["language"] ?? "en")
        .slice(0, 2)
        .toLowerCase(),
    };
  } catch {
    return null;
  }
}

const HUMAN_CLAIM =
  /\b(real person|not an? (bot|ai|robot|machine)|i'?m (a )?human|soy (una persona|human[oa])|sou (uma pessoa|human[oa])|no soy un (bot|robot)|não sou um (bot|robô)|vraie personne|persona reale|echter mensch)\b/i;
const CONFIRMED =
  /\b(you('re| are)|(booking|reservation|tour|pickup|spot|seat)s? (is|are)|it('s| is)) (now |all |already )?(set|booked|confirmed|reserved|cancelled|canceled)\b|\b(reserva|tour|passeio) (está|queda|fica) confirmad[oa]/i;

/** Why this text must not be sent, or null when it may. `amounts`: every price we can stand behind. */
export function replyProblem(reply: string, amounts: Set<number>): string | null {
  if (reply.length < 20) return "The answer was empty.";
  if (reply.length > 2500) return "The answer was too long.";
  for (const url of reply.match(/\b(?:https?:\/\/|www\.)[^\s)<>\]]+/gi) ?? []) {
    const host = url
      .replace(/^https?:\/\//i, "")
      .split(/[/?#:]/)[0]!
      .toLowerCase();
    if (!/^(www\.)?tuktuk24lisbon\.com[.,]?$/.test(host))
      return "It wanted to send a link that is not yours.";
  }
  if (/[$£]\s?\d|\d\s?(usd|gbp|dollars?|pounds?)\b/i.test(reply))
    return "It gave a price in another currency.";
  if (/\d\s?%/.test(reply)) return "It wrote about a percentage or discount.";
  const euro =
    /(?:€|\beur(?:os?)?\b)\s?(\d+(?:[.,]\d+)*)|(\d+(?:[.,]\d+)*)\s?(?:€|eur(?:os?)?\b)/gi;
  for (const m of reply.matchAll(euro)) {
    const n = Number((m[1] ?? m[2])!.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!amounts.has(n)) return `It gave a price I could not check: €${m[1] ?? m[2]}.`;
  }
  if (HUMAN_CLAIM.test(reply)) return "It wrote something wrong about being a person.";
  if (CONFIRMED.test(reply)) return "It wrote as if a booking was confirmed.";
  return null;
}

/** Every total for 1 to 16 guests, with and without hotel pickup. */
export function possibleAmounts(prices: number[], pickup: number): Set<number> {
  const out = new Set([pickup]);
  for (const p of prices)
    for (let n = 1; n <= 16; n++) {
      out.add(p * n);
      out.add(p * n + pickup);
    }
  return out;
}

const SIGN: Record<string, string> = {
  en: "TukTuk24's AI assistant\nPrefer a person? Just say so and someone from our team will answer.",
  pt: "Assistente de IA da TukTuk24\nPrefere falar com uma pessoa? Diga-nos e alguém da equipa responde.",
  es: "Asistente de IA de TukTuk24\n¿Prefieres hablar con una persona? Dínoslo y alguien del equipo te responderá.",
  fr: "Assistant IA de TukTuk24\nVous préférez parler à une personne ? Dites-le-nous et l'équipe vous répondra.",
  it: "Assistente IA di TukTuk24\nPreferisci una persona? Diccelo e qualcuno del team ti risponderà.",
  de: "KI-Assistent von TukTuk24\nLieber mit einem Menschen? Sagen Sie es uns und jemand aus dem Team antwortet.",
};
/** Guests must know that an AI wrote to them (EU AI Act, Article 50). */
export const withAiSign = (reply: string, language: string) =>
  `${reply}\n\n${SIGN[language] ?? SIGN["en"]}`;
