import { useEffect } from "react";

const loaded = new Set<string>();

/**
 * Dynamically load a Google Font by family name (spec §5.2 "Load the Google
 * Font dynamically"). Idempotent — each family is injected at most once.
 */
export function useGoogleFont(family: string | undefined) {
  useEffect(() => {
    if (!family) return;
    // System/installed fonts don't need a Google Fonts request.
    const system = ["Inter", "system-ui", "Arial", "sans-serif"];
    if (system.includes(family) || loaded.has(family)) return;
    loaded.add(family);
    const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(
      family,
    )}:wght@400;500;600;700;800&display=swap`;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.qubFont = family;
    document.head.appendChild(link);
  }, [family]);
}
