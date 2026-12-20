import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * The page itself scrolls, and every screen is rendered into the same page. A
 * new screen must therefore start at the top, and a list must come back where
 * it was left. `key` names the screen on show; `keep` says whether its
 * position is worth remembering (main screens yes, detail and form no).
 */
export function useScrollMemory(key, keep) {
  const positions = useRef(new Map());
  const current = useRef({ key, keep });

  useEffect(() => {
    // The browser's own restoration runs before React has rendered the screen.
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    const onScroll = () => {
      if (current.current.keep) positions.current.set(current.current.key, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    current.current = { key, keep };
    window.scrollTo(0, keep ? positions.current.get(key) ?? 0 : 0);
  }, [key, keep]);
}
