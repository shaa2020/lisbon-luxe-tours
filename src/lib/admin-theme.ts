import { useEffect, useLayoutEffect } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Turns on the admin colours and type for the whole document while mounted. */
export function useAdminTheme() {
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("admin");
    return () => root.classList.remove("admin");
  }, []);
}
