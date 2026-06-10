import type { EndingScreenDto, WelcomeScreenDto } from "@qub/shared";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Toggle, SettingRow } from "@/components/ui/toggle";

function Labeled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

export function WelcomeSettings({
  welcome,
  onSave,
  onRemove,
}: {
  welcome: WelcomeScreenDto | null;
  onSave: (patch: { title?: string; description?: string | null; buttonText?: string }) => void;
  onRemove: () => void;
}) {
  if (!welcome) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          A welcome screen greets respondents before the first question.
        </p>
        <Button variant="brand" onClick={() => onSave({ title: "Welcome!" })}>
          Add welcome screen
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">
        Welcome screen
      </span>
      <Labeled label="Title">
        <Input value={welcome.title} onChange={(e) => onSave({ title: e.target.value })} />
      </Labeled>
      <Labeled label="Description">
        <textarea
          value={welcome.description ?? ""}
          onChange={(e) => onSave({ description: e.target.value || null })}
          rows={2}
          className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        />
      </Labeled>
      <Labeled label="Button text">
        <Input value={welcome.buttonText} onChange={(e) => onSave({ buttonText: e.target.value })} />
      </Labeled>
      <Button variant="outline" className="text-red-600" onClick={onRemove}>
        <Trash2 className="h-4 w-4" /> Remove welcome screen
      </Button>
    </div>
  );
}

export function EndingSettings({
  ending,
  canDelete,
  onSave,
  onDelete,
}: {
  ending: EndingScreenDto;
  canDelete: boolean;
  onSave: (patch: {
    title?: string;
    description?: string | null;
    buttonText?: string;
    properties?: EndingScreenDto["properties"];
  }) => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-4">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">
        Ending screen
      </span>
      <Labeled label="Title">
        <Input value={ending.title} onChange={(e) => onSave({ title: e.target.value })} />
      </Labeled>
      <Labeled label="Description">
        <textarea
          value={ending.description ?? ""}
          onChange={(e) => onSave({ description: e.target.value || null })}
          rows={2}
          className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        />
      </Labeled>
      <SettingRow label="Show button">
        <Toggle
          checked={ending.properties.showButton !== false}
          onChange={(v) => onSave({ properties: { ...ending.properties, showButton: v } })}
        />
      </SettingRow>
      {ending.properties.showButton !== false ? (
        <Labeled label="Button text">
          <Input value={ending.buttonText} onChange={(e) => onSave({ buttonText: e.target.value })} />
        </Labeled>
      ) : null}
      <SettingRow label="Show share icons">
        <Toggle
          checked={!!ending.properties.shareIcons}
          onChange={(v) => onSave({ properties: { ...ending.properties, shareIcons: v } })}
        />
      </SettingRow>
      <Labeled label="Redirect URL (optional)">
        <Input
          value={ending.properties.buttonLink ?? ""}
          placeholder="https://"
          onChange={(e) =>
            onSave({ properties: { ...ending.properties, buttonLink: e.target.value || null } })
          }
        />
      </Labeled>
      {canDelete ? (
        <Button variant="outline" className="text-red-600" onClick={onDelete}>
          <Trash2 className="h-4 w-4" /> Delete ending
        </Button>
      ) : null}
    </div>
  );
}
