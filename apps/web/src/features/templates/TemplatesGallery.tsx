import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Eye, FileText, Search } from "lucide-react";
import { qk, type PublicFormResult, type TemplateSummaryDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useTemplates, useUseTemplate } from "./hooks";
import { publicApi } from "@/features/public/api";
import { FormFlow } from "@/renderer/FormFlow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/** Public template gallery (spec §4.3). `category` filters to one section. */
export function TemplatesGallery({
  category,
  workspaceId,
}: {
  category?: string;
  workspaceId?: string;
}) {
  const { data: templates, isLoading } = useTemplates();
  const { session } = useAuth();
  const navigate = useNavigate();
  const activeWorkspaceId = workspaceId ?? session?.workspaces[0]?.id ?? "";
  const useTemplate = useUseTemplate(activeWorkspaceId);
  const [preview, setPreview] = React.useState<TemplateSummaryDto | null>(null);
  const [query, setQuery] = React.useState("");
  const [activeCat, setActiveCat] = React.useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  const all = templates ?? [];
  // Route-level scope (the /templates/$category page); search filters within it.
  const scoped = category
    ? all.filter((t) => t.category.toLowerCase() === category.toLowerCase())
    : all;
  const chipCategories = [...new Set(scoped.map((t) => t.category))].sort();

  const q = query.trim().toLowerCase();
  const visible = scoped.filter((t) => {
    if (activeCat && t.category !== activeCat) return false;
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      (t.description?.toLowerCase().includes(q) ?? false)
    );
  });
  const categories = [...new Set(visible.map((t) => t.category))];

  function handleUse(t: TemplateSummaryDto) {
    if (!session) {
      navigate({ to: "/signup" });
      return;
    }
    useTemplate.mutate(t.id, {
      onSuccess: (form) => navigate({ to: "/form/$formId/create", params: { formId: form.id } }),
    });
  }

  if (scoped.length === 0) {
    return <p className="py-16 text-center text-muted">No templates here yet.</p>;
  }

  return (
    <>
      <div className="mb-8 flex flex-col gap-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates…"
            aria-label="Search templates"
            className="pl-9"
          />
        </div>
        {chipCategories.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant={activeCat === null ? "brand" : "outline"}
              size="sm"
              onClick={() => setActiveCat(null)}
            >
              All
            </Button>
            {chipCategories.map((cat) => (
              <Button
                key={cat}
                variant={activeCat === cat ? "brand" : "outline"}
                size="sm"
                onClick={() => setActiveCat((c) => (c === cat ? null : cat))}
              >
                {cat}
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-muted">
          No templates match your search.
        </p>
      ) : null}

      {categories.map((cat) => (
        <section key={cat} className="mb-10">
          <h2 className="mb-4 text-lg font-semibold text-ink">{cat}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible
              .filter((t) => t.category === cat)
              .map((t) => (
                <div key={t.id} className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-sm">
                  <h3 className="font-semibold text-ink">{t.title}</h3>
                  <p className="mt-1 flex-1 text-sm text-muted">{t.description ?? "A ready-made form to start from."}</p>
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                    <FileText className="h-3.5 w-3.5" />
                    {t.fieldCount} question{t.fieldCount === 1 ? "" : "s"}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button variant="brand" size="sm" onClick={() => handleUse(t)} disabled={useTemplate.isPending}>
                      Use template
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPreview(t)}>
                      <Eye className="h-4 w-4" /> Preview
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}

      {preview ? (
        <TemplatePreviewModal
          template={preview}
          onClose={() => setPreview(null)}
          onUse={() => {
            setPreview(null);
            handleUse(preview);
          }}
          useDisabled={useTemplate.isPending}
        />
      ) : null}
    </>
  );
}

function TemplatePreviewModal({
  template,
  onClose,
  onUse,
  useDisabled,
}: {
  template: TemplateSummaryDto;
  onClose: () => void;
  onUse: () => void;
  useDisabled: boolean;
}) {
  const { data } = useQuery<PublicFormResult>({
    queryKey: qk.publicForm(template.slug),
    queryFn: () => publicApi.getForm(template.slug),
    retry: false,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-card bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold text-ink">{template.title}</h2>
          <div className="flex gap-2">
            <Button variant="brand" size="sm" onClick={onUse} disabled={useDisabled}>
              Use this template
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </header>
        <div className="flex-1 overflow-hidden bg-canvas">
          {data && data.state === "ok" ? (
            <FormFlow form={data.form} mode="preview" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Spinner className="h-8 w-8" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
