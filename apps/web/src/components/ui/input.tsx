import * as React from "react";
import { cn } from "@/lib/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm font-medium text-ink shadow-sm placeholder:font-normal placeholder:text-muted/70 transition-all duration-200 hover:border-ink/20 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100 disabled:opacity-50 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger-soft",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
