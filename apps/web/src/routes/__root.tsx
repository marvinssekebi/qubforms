import {
  createRootRouteWithContext,
  Outlet,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Toaster } from "sonner";
import {
  ErrorPage,
  isErrorStatusCode,
  type ErrorStatusCode,
} from "@/components/errors/ErrorPage";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  notFoundComponent: () => <ErrorPage status={404} />,
  errorComponent: RootErrorComponent,
});

function RootComponent() {
  return (
    <>
      {/* Skip link for keyboard / screen-reader users (a11y, spec §5.2). */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <div id="main">
        <Outlet />
      </div>
      <Toaster position="top-center" richColors closeButton />
    </>
  );
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  const status = getErrorStatus(error);
  const technicalMessage =
    import.meta.env.DEV && error instanceof Error ? error.message : undefined;

  return (
    <ErrorPage
      status={status}
      onRetry={reset}
      technicalMessage={technicalMessage}
    />
  );
}

function getErrorStatus(error: unknown): ErrorStatusCode {
  if (error instanceof Response && isErrorStatusCode(error.status)) {
    return error.status;
  }

  if (typeof error === "object" && error !== null && "status" in error) {
    const status = Number(error.status);
    if (isErrorStatusCode(status)) return status;
  }

  return 500;
}
