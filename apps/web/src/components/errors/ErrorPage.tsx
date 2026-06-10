import { useEffect } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Home,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const ERROR_STATUS_CODES = [
  400, 401, 403, 404, 408, 409, 410, 422, 429, 500, 501, 502, 503, 504,
] as const;

export type ErrorStatusCode = (typeof ERROR_STATUS_CODES)[number];

type ErrorPageConfig = {
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
};

const ERROR_PAGE_CONFIG: Record<ErrorStatusCode, ErrorPageConfig> = {
  400: {
    eyebrow: "Bad request",
    title: "That request did not quite add up.",
    description:
      "Something in the request was incomplete or invalid. Check the details and try again.",
    accent: "from-amber-400 to-orange-500",
  },
  401: {
    eyebrow: "Sign in required",
    title: "This page needs a proper introduction.",
    description:
      "Sign in to continue. If you were already signed in, your session may have expired.",
    accent: "from-sky-400 to-blue-600",
  },
  403: {
    eyebrow: "Access denied",
    title: "This area is not open to you.",
    description:
      "Your account does not have permission to view this page. Ask a workspace owner if that seems wrong.",
    accent: "from-rose-400 to-red-600",
  },
  404: {
    eyebrow: "Page not found",
    title: "This page slipped out of the form.",
    description:
      "The link may be outdated, or the page may have moved. There is plenty still waiting back home.",
    accent: "from-indigo-400 to-violet-600",
  },
  408: {
    eyebrow: "Request timed out",
    title: "The connection took too long.",
    description:
      "The request did not finish in time. Check your connection, then give it another go.",
    accent: "from-cyan-400 to-blue-600",
  },
  409: {
    eyebrow: "Conflict",
    title: "Two changes crossed paths.",
    description:
      "The page changed while you were working. Refresh to get the latest version before trying again.",
    accent: "from-amber-400 to-yellow-600",
  },
  410: {
    eyebrow: "Gone",
    title: "This page has been retired.",
    description:
      "The resource you followed is no longer available and does not have a new address.",
    accent: "from-slate-400 to-slate-600",
  },
  422: {
    eyebrow: "Unable to process",
    title: "A few details need another look.",
    description:
      "We understood the request, but some of its information could not be processed.",
    accent: "from-fuchsia-400 to-purple-600",
  },
  429: {
    eyebrow: "Too many requests",
    title: "A short pause will do the trick.",
    description:
      "There have been too many requests in a short time. Wait a moment before trying again.",
    accent: "from-orange-400 to-red-500",
  },
  500: {
    eyebrow: "Internal server error",
    title: "Something behind the scenes went sideways.",
    description:
      "Your work is likely still safe. Try again, and we will pick things up from there.",
    accent: "from-rose-400 to-pink-600",
  },
  501: {
    eyebrow: "Not implemented",
    title: "This part is still on the drawing board.",
    description:
      "The feature is not available yet. Head back and continue with the tools that are ready.",
    accent: "from-violet-400 to-indigo-600",
  },
  502: {
    eyebrow: "Bad gateway",
    title: "Two services are not talking properly.",
    description:
      "We received an invalid response from an upstream service. This is usually temporary.",
    accent: "from-red-400 to-rose-600",
  },
  503: {
    eyebrow: "Service unavailable",
    title: "Qub-Forms is taking a brief pause.",
    description:
      "We may be completing maintenance or handling unusual demand. Please try again shortly.",
    accent: "from-blue-400 to-indigo-600",
  },
  504: {
    eyebrow: "Gateway timeout",
    title: "A service took too long to answer.",
    description:
      "An upstream service did not respond in time. Wait a moment, then retry the request.",
    accent: "from-cyan-400 to-indigo-600",
  },
};

type ErrorPageProps = {
  status: ErrorStatusCode;
  onRetry?: () => void;
  technicalMessage?: string;
};

export function isErrorStatusCode(value: number): value is ErrorStatusCode {
  return ERROR_STATUS_CODES.some((status) => status === value);
}

export function ErrorPage({
  status,
  onRetry,
  technicalMessage,
}: ErrorPageProps) {
  const config = ERROR_PAGE_CONFIG[status];
  const isAuthError = status === 401;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${status} ${config.eyebrow} | Qub-Forms`;
    return () => {
      document.title = previousTitle;
    };
  }, [config.eyebrow, status]);

  return (
    <main className="relative isolate min-h-full overflow-hidden bg-[#f7f7f5] text-ink">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 opacity-60 [background-image:linear-gradient(to_right,#deded9_1px,transparent_1px),linear-gradient(to_bottom,#deded9_1px,transparent_1px)] [background-size:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent_82%)]"
      />
      <div
        aria-hidden="true"
        className={cn(
          "absolute left-[62%] top-[-15rem] -z-10 h-[36rem] w-[36rem] rounded-full bg-gradient-to-br opacity-15 blur-3xl",
          config.accent,
        )}
      />

      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 sm:px-10">
        <Link to="/" aria-label="Qub-Forms home">
          <Wordmark className="transition-opacity hover:opacity-70" />
        </Link>
        <span className="hidden rounded-full border border-black/10 bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted backdrop-blur sm:inline-flex">
          Status {status}
        </span>
      </header>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-6 pb-16 pt-10 sm:px-10 md:min-h-[calc(100vh-96px)] md:grid-cols-[minmax(0,1fr)_minmax(300px,0.78fr)] md:pb-24 md:pt-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full bg-gradient-to-br shadow-[0_0_0_5px_rgba(255,255,255,0.8)]",
                config.accent,
              )}
            />
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-muted">
              {config.eyebrow}
            </p>
          </div>

          <h1 className="mt-7 max-w-xl text-balance text-4xl font-black leading-[1.02] tracking-[-0.045em] sm:text-6xl">
            {config.title}
          </h1>
          <p className="mt-6 max-w-lg text-pretty text-base leading-7 text-muted sm:text-lg">
            {config.description}
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            {onRetry ? (
              <ActionButton icon={RefreshCw} onClick={onRetry}>
                Try again
              </ActionButton>
            ) : isAuthError ? (
              <Link
                to="/login"
                className={buttonVariants({ variant: "brand", size: "lg" })}
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to="/"
                className={buttonVariants({ variant: "brand", size: "lg" })}
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                Back to home
              </Link>
            )}

            <button
              type="button"
              onClick={() => window.history.back()}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Go back
            </button>
          </div>

          {technicalMessage ? (
            <details className="mt-8 max-w-lg text-sm text-muted">
              <summary className="cursor-pointer select-none font-medium text-ink/70 hover:text-ink">
                Technical details
              </summary>
              <p className="mt-3 break-words rounded-xl border border-line bg-white/70 p-4 font-mono text-xs leading-5">
                {technicalMessage}
              </p>
            </details>
          ) : null}
        </div>

        <div className="relative flex min-h-64 items-center justify-center md:min-h-[28rem]">
          <div
            aria-hidden="true"
            className="absolute h-64 w-64 rotate-6 rounded-[3rem] border border-black/10 bg-white/55 shadow-[0_30px_80px_rgba(15,23,42,0.12)] backdrop-blur-sm sm:h-80 sm:w-80"
          />
          <div
            aria-hidden="true"
            className="absolute h-64 w-64 -rotate-3 rounded-[3rem] border border-white/80 bg-white/45 sm:h-80 sm:w-80"
          />
          <p
            aria-hidden="true"
            className="relative bg-gradient-to-br from-ink via-ink to-black/45 bg-clip-text text-[9rem] font-black leading-none tracking-[-0.1em] text-transparent drop-shadow-sm sm:text-[12rem]"
          >
            {status}
          </p>
          <span className="sr-only">Error {status}</span>
        </div>
      </section>
    </main>
  );
}

function ActionButton({
  children,
  icon: Icon,
  onClick,
}: {
  children: ReactNode;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={buttonVariants({ variant: "brand", size: "lg" })}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {children}
    </button>
  );
}
