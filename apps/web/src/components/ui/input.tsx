import * as React from "react";
import { cn } from "@/lib/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium placeholder:font-normal placeholder:text-muted/70 transition-all duration-300 hover:border-brand/40 focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100 disabled:opacity-50 aria-[invalid=true]:border-red-500 aria-[invalid=true]:ring-red-200",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
