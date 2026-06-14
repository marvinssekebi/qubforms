import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { useWorkspaceIntegrations } from "@/features/integrations/hooks";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/integrations")({
  component: IntegrationsPage,
});

function IntegrationsPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data, isLoading } = useWorkspaceIntegrations(wsId);

  if (!session) return null;

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Integrations</h1>
      {isLoading || !data ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="space-y-6">
          <Section title="Webhooks" description="Endpoints across all forms in this workspace.">
            {data.webhooks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No webhooks yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.webhooks.map((w) => (
                  <div key={w.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{w.formTitle}</p>
                      <p className="truncate text-xs text-muted">{w.url}</p>
                    </div>
                    {w.failedCount > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                        {w.failedCount} failed
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {w.enabled ? "ok" : "disabled"}
                      </span>
                    )}
                    <Link
                      to="/form/$formId/connect"
                      params={{ formId: w.formId }}
                      className="text-sm font-medium text-brand hover:underline"
                    >
                      Manage
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="API keys" description="Workspace keys for the public API.">
            {data.apiKeys.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No API keys yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {data.apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{k.name}</p>
                      <p className="truncate text-xs text-muted">
                        {k.hint}… · {k.lastUsedAt ? `last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : "never used"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3">
              <Link to="/settings/api" className="text-sm font-medium text-brand hover:underline">
                Manage API keys in Settings →
              </Link>
            </div>
          </Section>
        </div>
      )}
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
