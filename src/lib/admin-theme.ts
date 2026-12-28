import { useEffect, useLayoutEffect } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Turns on the admin colours and type for the whole document while mounted. */
export function useAdminTheme() {
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("admin");
    // The phone's status bar takes this colour in the app: match the white header.
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (bar) bar.content = "#ffffff";
    return () => {
      // Between two admin pages the look must not change, not even for a moment.
      if (window.location.pathname.startsWith("/admin")) return;
      root.classList.remove("admin");
      if (bar) bar.content = "#111111";
    };
  }, []);
}
