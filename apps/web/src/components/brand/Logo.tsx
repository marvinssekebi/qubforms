import { cn } from "@/lib/cn";

/**
 * The Qub-Forms cube mark. Used in the app shell, auth pages, emails (as SVG),
 * and the public form footer badge. `className` controls size via width/height.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("h-7 w-7", className)}
      role="img"
      aria-label="Qub-Forms"
    >
      <rect width="32" height="32" rx="7" className="fill-brand" />
      <path
        d="M16 6 26 11.5v9L16 26 6 20.5v-9L16 6Z"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M16 6v20M6 11.5 16 17l10-5.5"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.85"
      />
    </svg>
  );
}
