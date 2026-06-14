import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { TemplatesGallery } from "@/features/templates/TemplatesGallery";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/templates")({
  component: TemplatesPage,
});

function TemplatesPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";

  return (
    <>
      <div className="mb-6 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Templates</h1>
        <p className="mt-2 text-muted">Start from a ready-made form and customize it in minutes.</p>
      </div>
      <TemplatesGallery workspaceId={wsId} />
    </>
  );
}
