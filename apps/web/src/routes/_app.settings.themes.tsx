import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, Copy } from "lucide-react";
import type { ThemeDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import { useThemes, useDeleteTheme } from "@/features/forms/hooks";
import { ThemeEditor } from "@/features/themes/ThemeEditor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export const Route = createFileRoute("/_app/settings/themes")({
  component: ThemesSettings,
});

/** Editor intent: edit an existing theme, or create one (optionally seeded). */
type EditorState =
  | { mode: "create" }
  | { mode: "edit"; theme: ThemeDto }
  | { mode: "duplicate"; from: ThemeDto };

function ThemesSettings() {
  const { session } = useAuth();
  const [wsId, setWsId] = React.useState(session?.workspaces[0]?.id ?? "");
  const { data: themes, isLoading } = useThemes(wsId);
  const deleteTheme = useDeleteTheme(wsId);

  const [editor, setEditor] = React.useState<EditorState | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<ThemeDto | null>(null);

  if (!session) return null;

  const workspaceThemes = (themes ?? []).filter((t) => t.workspaceId);
  const builtinThemes = (themes ?? []).filter((t) => !t.workspaceId);

  return (
    <SettingsShell session={session} active="themes">
      {session.workspaces.length > 1 ? (
        <select
          aria-label="Workspace"
          value={wsId}
          onChange={(e) => setWsId(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-medium"
        >
          {session.workspaces.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <SettingsSection
            title="Your themes"
            description="Custom themes available to every form in this workspace."
          >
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
                    <TileButton
                      label="Duplicate"
                      onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </TileButton>
                    <TileButton label="Delete" onClick={() => setPendingDelete(t)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </TileButton>
                  </ThemeTile>
                ))}
              </div>
            )}
          </SettingsSection>

          <SettingsSection title="Gallery" description="Built-in themes. Duplicate one to customize it.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {builtinThemes.map((t) => (
                <ThemeTile key={t.id} theme={t}>
                  <TileButton
                    label="Duplicate"
                    onClick={() => setEditor({ mode: "duplicate", from: { ...t, name: `${t.name} copy` } })}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </TileButton>
                </ThemeTile>
              ))}
            </div>
          </SettingsSection>
        </>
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
    </SettingsShell>
  );
}

function ThemeTile({ theme, children }: { theme: ThemeDto; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div
        className="flex h-20 flex-col items-start justify-center gap-1.5 p-3"
        style={{ background: theme.colors.background, fontFamily: theme.fontFamily }}
      >
        <span className="text-sm font-semibold" style={{ color: theme.colors.question }}>
          {theme.name}
        </span>
        <span
          className="rounded px-2 py-0.5 text-xs"
          style={{ background: theme.colors.button, color: theme.colors.buttonText }}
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
