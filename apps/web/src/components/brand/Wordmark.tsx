import { BRAND_NAME } from "@qub/shared";
import { cn } from "@/lib/cn";
import { Logo } from "./Logo";

/** Logo + wordmark lockup. The canonical Qub-Forms brand signature. */
export function Wordmark({
  className,
  logoClassName,
  showText = true,
}: {
  className?: string;
  logoClassName?: string;
  showText?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold", className)}>
      <Logo className={logoClassName} />
      {showText ? (
        <span className="text-lg tracking-tight text-ink">{BRAND_NAME}</span>
      ) : null}
    </span>
  );
}
