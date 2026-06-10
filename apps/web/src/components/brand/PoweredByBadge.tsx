import { BRAND_NAME } from "@qub/shared";
import { cn } from "@/lib/cn";
import { Logo } from "./Logo";

/**
 * The "Powered by Qub-Forms" badge shown on public forms when a form's
 * `settings.showQubFormsBranding` is true (spec §3 / §5.3 branding toggle).
 *
 * Rendering is gated by the `show` prop so the public renderer can wire it
 * directly to the form setting. Links back to the marketing site for attribution.
 */
export function PoweredByBadge({
  show,
  className,
}: {
  show: boolean;
  className?: string;
}) {
  if (!show) return null;
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted shadow-sm backdrop-blur transition-colors hover:text-ink",
        className,
      )}
    >
      <Logo className="h-4 w-4" />
      <span>
        Powered by <span className="font-semibold text-ink">{BRAND_NAME}</span>
      </span>
    </a>
  );
}
