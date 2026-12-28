/**
 * Alerts shown by the Android app itself, not by Chrome (app version 1.4 and later).
 *
 * "Turn on alerts" opens the app with a secret word. The app asks Google for a push
 * address and comes back with that address and the word after "#" in the link. An
 * address without our word is ignored, or any link could add a stranger's phone.
 */
const WORD = "tt24-alerts-word";
const SAVED = "tt24-alerts-endpoint";
const HASH = "#tt24=";
export const FIRST_WITH_ALERTS = 5;

type Answer = { n: string; e?: string; p?: string; a?: string; f?: "blocked" | "failed" };

/** Read once, before a redirect to the login page can drop it. */
function readAnswer(): Answer | null {
  if (typeof window === "undefined") return null;
  try {
    if (window.location.hash.startsWith(HASH)) {
      sessionStorage.setItem(HASH, window.location.hash.slice(HASH.length));
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
    const raw = sessionStorage.getItem(HASH);
    if (!raw) return null;
    const a = JSON.parse(atob(raw.replace(/-/g, "+").replace(/_/g, "/"))) as Answer;
    const ours = Boolean(a.n) && a.n === localStorage.getItem(WORD);
    const google = !a.e || a.e.startsWith("https://fcm.googleapis.com/");
    if (ours && google) return a;
    sessionStorage.removeItem(HASH);
    return null;
  } catch {
    return null;
  }
}
let answer = readAnswer();

/** The app's answer, given once to the first signed-in page. */
export function takeAppAnswer() {
  const a = answer;
  answer = null;
  if (a) sessionStorage.removeItem(HASH);
  return a;
}

export const appAlertsEndpoint = () => localStorage.getItem(SAVED);
export const rememberAppAlerts = (endpoint: string) => localStorage.setItem(SAVED, endpoint);

const open = (action: "on" | "off", word: string) => {
  window.location.href = `intent://alerts/${action}?n=${word}#Intent;scheme=tuktuk24;package=com.tuktuk24.admin;end`;
};

/** Must run directly from a tap: Chrome opens apps only then. */
export function turnOnAppAlerts() {
  const word = crypto.randomUUID();
  localStorage.setItem(WORD, word);
  open("on", word);
}

export function turnOffAppAlerts() {
  const word = localStorage.getItem(WORD);
  localStorage.removeItem(WORD);
  localStorage.removeItem(SAVED);
  if (word) open("off", word);
}
