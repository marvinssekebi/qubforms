import { createFileRoute } from "@tanstack/react-router";
import { MarketingHeader } from "@/components/app/MarketingHeader";
import { TemplatesGallery } from "@/features/templates/TemplatesGallery";

export const Route = createFileRoute("/templates")({
  component: TemplatesPage,
});

function TemplatesPage() {
  return (
    <div className="min-h-full">
      <MarketingHeader />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-8 max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink">Templates</h1>
          <p className="mt-2 text-muted">
            Start from a ready-made form and customize it in minutes.
          </p>
        </div>
        <TemplatesGallery />
      </main>
    </div>
  );
}
