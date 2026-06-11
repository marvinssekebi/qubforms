import * as React from "react";
import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/brand/Wordmark";

/** Centered card layout for all authentication screens, with brand header. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden px-6 py-12">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
      <div className="relative w-full max-w-md">
        <Link to="/" className="mb-10 flex justify-center">
          <Wordmark />
        </Link>
        <div className="rounded-card border border-white/80 bg-surface/90 p-6 shadow-[0_24px_80px_rgba(31,31,29,.10)] backdrop-blur sm:p-10">
          <h1 className="text-3xl font-semibold tracking-[-0.04em] text-ink">{title}</h1>
          {subtitle ? <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
        {footer ? (
          <p className="mt-5 text-center text-sm text-muted">{footer}</p>
        ) : null}
      </div>
    </div>
  );
}
