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
    <div className="flex min-h-full items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center">
          <Wordmark />
        </Link>
        <div className="rounded-card border border-line bg-surface p-7 shadow-sm">
          <h1 className="text-xl font-bold tracking-tight text-ink">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? (
          <p className="mt-5 text-center text-sm text-muted">{footer}</p>
        ) : null}
      </div>
    </div>
  );
}
