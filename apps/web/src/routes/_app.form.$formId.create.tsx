import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Eye, List, SlidersHorizontal, Trash2 } from "lucide-react";
import type { FieldType } from "@qub/shared";
import { FullPageSpinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  useCreateEnding,
  useCreateField,
  useCreateLogicRule,
  useDeleteEnding,
  useDeleteField,
  useDeleteLogicRule,
  useDeleteWelcome,
  useDuplicateField,
  useForm,
  usePublishForm,
  useReorderField,
  useUpdateEnding,
  useUpdateForm,
  useUpdateLogicRule,
  useUpsertWelcome,
} from "@/features/forms/hooks";
import { useFieldAutosave } from "@/features/builder/useAutosave";
import { BuilderTopBar } from "@/features/builder/BuilderTopBar";
import { FieldList, type Selection } from "@/features/builder/FieldList";
import { CenterPreview } from "@/features/builder/CenterPreview";
import { AddContentModal } from "@/features/builder/AddContentModal";
import { FormSettingsDialog } from "@/features/builder/FormSettingsDialog";
import { ThemePicker } from "@/features/builder/ThemePicker";
import { VariablesDialog } from "@/features/builder/VariablesDialog";
import {
  QuestionSettings,
  type RecallOption,
} from "@/features/builder/settings/QuestionSettings";
import { LogicPanel } from "@/features/builder/settings/LogicPanel";
import { WelcomeSettings, EndingSettings } from "@/features/builder/settings/ScreenSettings";

export const Route = createFileRoute("/_app/form/$formId/create")({
  component: BuilderPage,
});

function BuilderPage() {
  const { formId } = Route.useParams();
  const { data: form, isLoading, isError } = useForm(formId);

  const [selection, setSelection] = React.useState<Selection>({ kind: "welcome" });
  const [addOpen, setAddOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [designOpen, setDesignOpen] = React.useState(false);
  const [varsOpen, setVarsOpen] = React.useState(false);
  const [panelTab, setPanelTab] = React.useState<"question" | "logic">("question");
  const [mobilePane, setMobilePane] = React.useState<"content" | "edit" | "preview">("content");

  const workspaceId = form?.workspaceId;

  const autosave = useFieldAutosave(formId);
  const createField = useCreateField(formId);
  const reorderField = useReorderField(formId);
  const deleteField = useDeleteField(formId);
  const duplicateField = useDuplicateField(formId);
  const updateForm = useUpdateForm(formId, workspaceId);
  const publishForm = usePublishForm(formId, workspaceId);
  const upsertWelcome = useUpsertWelcome(formId);
  const deleteWelcome = useDeleteWelcome(formId);
  const createEnding = useCreateEnding(formId);
  const updateEnding = useUpdateEnding(formId);
  const deleteEnding = useDeleteEnding(formId);
  const createLogicRule = useCreateLogicRule(formId);
  const updateLogicRule = useUpdateLogicRule(formId);
  const deleteLogicRule = useDeleteLogicRule(formId);

  // Default selection to the first field once the form loads.
  React.useEffect(() => {
    if (form && selection.kind === "welcome" && !form.welcomeScreen && form.fields[0]) {
      setSelection({ kind: "field", id: form.fields[0].id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form?.id]);

  if (isLoading) return <FullPageSpinner />;
  if (isError || !form) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted">This form could not be loaded.</p>
      </div>
    );
  }

  async function addField(type: FieldType) {
    const afterFieldId =
      selection.kind === "field" ? selection.id : form!.fields.at(-1)?.id ?? null;
    const field = await createField.mutateAsync({ type, afterFieldId });
    setSelection({ kind: "field", id: field.id });
  }

  async function addEnding() {
    const ending = await createEnding.mutateAsync({ title: "Thank you!" });
    setSelection({ kind: "ending", id: ending.id });
  }

  const selectedField =
    selection.kind === "field" ? form.fields.find((f) => f.id === selection.id) : undefined;
  const selectedEnding =
    selection.kind === "ending" ? form.endings.find((e) => e.id === selection.id) : undefined;

  // Recall can reference any earlier answer or any variable (spec §5.2).
  const recallOptions: RecallOption[] = selectedField
    ? [
        ...form.fields
          .slice(0, form.fields.indexOf(selectedField))
          .map((f, i) => ({ token: f.ref, label: `${i + 1}. ${f.title?.trim() || "Untitled"}` })),
        ...form.variables.map((v) => ({ token: v.name, label: `var: ${v.name}` })),
      ]
    : [];

  return (
    <div className="flex h-dvh flex-col">
      <BuilderTopBar
        form={form}
        saveState={autosave.state}
        onTitleChange={(title) => updateForm.mutate({ title })}
        onOpenDesign={() => setDesignOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onPublish={() => publishForm.mutate()}
        isPublishing={publishForm.isPending}
      />

      <div className="grid grid-cols-3 border-b border-black/10 bg-white p-1.5 lg:hidden">
        <MobilePaneButton active={mobilePane === "content"} onClick={() => setMobilePane("content")} icon={<List className="h-4 w-4" />}>
          Content
        </MobilePaneButton>
        <MobilePaneButton active={mobilePane === "edit"} onClick={() => setMobilePane("edit")} icon={<SlidersHorizontal className="h-4 w-4" />}>
          Edit
        </MobilePaneButton>
        <MobilePaneButton active={mobilePane === "preview"} onClick={() => setMobilePane("preview")} icon={<Eye className="h-4 w-4" />}>
          Preview
        </MobilePaneButton>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden lg:grid lg:grid-cols-[272px_minmax(0,1fr)_336px]">
        <aside className={cn("h-full overflow-hidden bg-[#f7f7f5] lg:block lg:border-r lg:border-black/10", mobilePane === "content" ? "block" : "hidden")}>
          <FieldList
            fields={form.fields}
            endings={form.endings}
            hasWelcome={!!form.welcomeScreen}
            selection={selection}
            onSelect={(next) => {
              setSelection(next);
              setMobilePane("edit");
            }}
            onAdd={() => setAddOpen(true)}
            onAddEnding={addEnding}
            onReorder={(fieldId, afterFieldId) => reorderField.mutate({ fieldId, afterFieldId })}
          />
        </aside>

        <div className={cn("h-full min-w-0 lg:block", mobilePane === "preview" ? "block" : "hidden")}>
          <CenterPreview form={form} selection={selection} />
        </div>

        <aside className={cn("h-full min-w-0 overflow-y-auto bg-white p-4 sm:p-5 lg:block lg:border-l lg:border-black/10", mobilePane === "edit" ? "block" : "hidden")}>
          {selection.kind === "welcome" ? (
            <WelcomeSettings
              welcome={form.welcomeScreen}
              onSave={(patch) => upsertWelcome.mutate(patch)}
              onRemove={() => {
                deleteWelcome.mutate();
                if (form.fields[0]) setSelection({ kind: "field", id: form.fields[0].id });
              }}
            />
          ) : selectedField ? (
            <div className="space-y-5">
              <div className="flex rounded-xl bg-canvas p-1 text-sm">
                {(["question", "logic"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPanelTab(tab)}
                    className={
                      "flex-1 rounded-md px-3 py-1.5 font-medium capitalize " +
                      (panelTab === tab ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")
                    }
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {panelTab === "question" ? (
                <>
                  <QuestionSettings
                    field={selectedField}
                    onSave={autosave.save}
                    recallOptions={recallOptions}
                  />
                  <div className="flex gap-2 border-t border-line pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const dup = await duplicateField.mutateAsync(selectedField.id);
                        setSelection({ kind: "field", id: dup.id });
                      }}
                    >
                      <Copy className="h-4 w-4" /> Duplicate
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600"
                      onClick={() => {
                        deleteField.mutate(selectedField.id);
                        setSelection({ kind: "welcome" });
                      }}
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  </div>
                </>
              ) : (
                <LogicPanel
                  form={form}
                  field={selectedField}
                  onManageVariables={() => setVarsOpen(true)}
                  onCreate={(input) => createLogicRule.mutate(input)}
                  onUpdate={(ruleId, patch) => updateLogicRule.mutate({ ruleId, patch })}
                  onDelete={(ruleId) => deleteLogicRule.mutate(ruleId)}
                />
              )}
            </div>
          ) : selectedEnding ? (
            <EndingSettings
              ending={selectedEnding}
              canDelete={form.endings.length > 1}
              onSave={(patch) => updateEnding.mutate({ endingId: selectedEnding.id, input: patch })}
              onDelete={() => {
                deleteEnding.mutate(selectedEnding.id);
                setSelection({ kind: "welcome" });
              }}
            />
          ) : (
            <p className="text-sm text-muted">Select an item to edit it.</p>
          )}
        </aside>
      </div>

      <AddContentModal open={addOpen} onClose={() => setAddOpen(false)} onPick={addField} />
      <FormSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        form={form}
        onSave={(patch) => updateForm.mutate(patch)}
      />
      <VariablesDialog
        open={varsOpen}
        onClose={() => setVarsOpen(false)}
        formId={formId}
        variables={form.variables}
      />
      {workspaceId ? (
        <ThemePicker
          open={designOpen}
          onClose={() => setDesignOpen(false)}
          workspaceId={workspaceId}
          activeThemeId={form.themeId}
          onPick={(themeId) => {
            updateForm.mutate({ themeId });
            setDesignOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function MobilePaneButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-10 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold transition-colors sm:text-sm",
        active ? "bg-ink text-white shadow-sm" : "text-muted hover:bg-black/[0.055] hover:text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
