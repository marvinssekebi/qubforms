import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { MarketingHeader } from "@/components/app/MarketingHeader";
import { TemplatesGallery } from "@/features/templates/TemplatesGallery";

export const Route = createFileRoute("/templates/$category")({
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  return (
    <div className="min-h-full">
      <MarketingHeader />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Link to="/templates" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> All templates
        </Link>
        <h1 className="mb-8 text-3xl font-bold capitalize tracking-tight text-ink">{category}</h1>
        <TemplatesGallery category={category} />
      </main>
    </div>
  );
}
