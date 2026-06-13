import { createFileRoute, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { FullPageSpinner } from "@/components/ui/spinner";

/**
 * Pathless guarded layout. The API independently enforces authorization
 * (spec §4: "never trust the client") — this guard is purely for UX routing.
 */
export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { session, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullPageSpinner />;
  if (!session) {
    // Capture where the user *wanted* to go, but never a path that already
    // points at an auth route. Without this, a transient re-render during the
    // navigation to /login re-reads location.href (now "/login?redirect=…")
    // and re-wraps the existing param, looping into
    // /login?redirect=/login?redirect=… ad infinitum.
    const wanted = location.href;
    const redirect = wanted.startsWith("/login") ? undefined : wanted;
    return <Navigate to="/login" search={redirect ? { redirect } : {}} />;
  }
  return <Outlet />;
}
