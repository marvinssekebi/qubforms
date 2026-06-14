import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { WorkspaceShell } from "@/components/app/WorkspaceShell";

export const Route = createFileRoute("/_app/workspaces/$wsSlug")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();

  if (!session) return null;

  const workspace = session.workspaces.find((w) => w.slug === wsSlug);
  if (!workspace) {
    const fallback = session.workspaces[0];
    return fallback ? (
      <Navigate to="/workspaces/$wsSlug" params={{ wsSlug: fallback.slug }} />
    ) : (
      <Navigate to="/" />
    );
  }

  return (
    <WorkspaceShell session={session} wsSlug={wsSlug}>
      <Outlet />
    </WorkspaceShell>
  );
}
