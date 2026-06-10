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
    return <Navigate to="/login" search={{ redirect: location.href }} />;
  }
  return <Outlet />;
}
