import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, Copy } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { useThemes, useDeleteTheme } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { themeAppearanceProps, themeToCssVars } from "@/renderer/theme";
import { ThemeArtwork } from "@/renderer/ThemeArtwork";

export const Route = createFileRoute("/_app/workspaces/$wsSlug/themes")({
  component: ThemesPage,
});

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; theme: ThemeDto }
  | { mode: "duplicate"; from: ThemeDto };

function ThemesPage() {
  const { session } = useAuth();
  const { wsSlug } = Route.useParams();
  const wsId = session?.workspaces.find((w) => w.slug === wsSlug)?.id ?? "";
  const { data: themes, isLoading } = useThemes(wsId);
  const deleteTheme = useDeleteTheme(wsId);

  const [editor, setEditor] = React.useState<EditorState | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<ThemeDto | null>(null);

  if (!session) return null;

  const workspaceThemes = (themes ?? []).filter((t) => t.workspaceId);
  const builtinThemes = (themes ?? []).filter((t) => !t.workspaceId);

  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink">Themes</h1>
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <div className="space-y-6">
          <Section title="Your themes" description="Custom themes available to every form in this workspace.">
            <div className="mb-4">
              <Button size="sm" onClick={() => setEditor({ mode: "create" })}>
                <Plus className="h-4 w-4" /> New theme
              </Button>
            </div>
            {workspaceThemes.length === 0 ? (
              <p className="text-sm text-muted">No custom themes yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {workspaceThemes.map((t) => (
                  <ThemeTile key={t.id} theme={t}>
                    <TileButton label="Edit" onClick={() => setEditor({ mode: "edit", theme: t })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Duplicate" onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}>
                      <Copy className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Delete" onClick={() => setPendingDelete(t)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </TileButton>
                  </ThemeTile>
                ))}
              </div>
            )}
          </Section>

          <Section title="Gallery" description="Built-in themes. Duplicate one to customize it.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {builtinThemes.map((t) => (
                <ThemeTile key={t.id} theme={t}>
                  <TileButton label="Duplicate" onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}>
                    <Copy className="h-3.5 w-3.5" />
                  </TileButton>
                </ThemeTile>
              ))}
            </div>
          </Section>
        </div>
      )}

      {wsId ? (
        <ThemeEditor
          open={!!editor}
          onClose={() => setEditor(null)}
          workspaceId={wsId}
          theme={editor?.mode === "edit" ? editor.theme : undefined}
          seedFrom={editor?.mode === "duplicate" ? editor.from : undefined}
        />
      ) : null}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete theme?"
        description="Forms using this theme will revert to the default theme. This can't be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteTheme.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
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

function ThemeTile({ theme, children }: { theme: ThemeDto; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div
        className="relative flex h-20 flex-col items-start justify-center gap-1.5 overflow-hidden p-3"
        style={themeToCssVars(theme)}
        {...themeAppearanceProps(theme)}
      >
        <ThemeArtwork theme={theme} compact />
        <span className="relative z-10 text-sm font-semibold" style={{ color: theme.colors.question }}>
          {theme.name}
        </span>
        <span
          className="q-theme-button relative z-10 rounded px-2 py-0.5 text-xs"
        >
          Button
        </span>
      </div>
      <div className="flex items-center gap-1 border-t border-line bg-surface px-2 py-1.5">
        {children}
      </div>
    </div>
  );
}

function TileButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded p-1.5 text-muted hover:bg-canvas hover:text-ink"
    >
      {children}
    </button>
  );
}
