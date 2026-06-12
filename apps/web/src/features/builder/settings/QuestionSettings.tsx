import type { FieldDto, FieldProperties, UpdateFieldInput } from "@qub/shared";
import { COUNTRIES, CURRENCIES, FIELD_REGISTRY } from "@qub/shared";
import { Input } from "@/components/ui/input";
import { Toggle, SettingRow } from "@/components/ui/toggle";
import { ChoicesEditor } from "./ChoicesEditor";

/** A recall token the builder can insert into question text (`@ref`). */
export interface RecallOption {
  token: string;
  label: string;
}

export function QuestionSettings({
  field,
  onSave,
  recallOptions = [],
}: {
  field: FieldDto;
  onSave: (fieldId: string, patch: UpdateFieldInput) => void;
  recallOptions?: RecallOption[];
}) {
  const meta = FIELD_REGISTRY[field.type];
  const p = field.properties;
  const setProp = (patch: Partial<FieldProperties>) =>
    onSave(field.id, { properties: patch });

  const insertRecall = (token: string) => {
    const sep = field.title && !field.title.endsWith(" ") ? " " : "";
    onSave(field.id, { title: `${field.title}${sep}@${token}` });
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
          {meta.label}
        </span>
      </div>

      <label className="block space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-ink">Question</span>
          {recallOptions.length > 0 ? (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) insertRecall(e.target.value);
              }}
              className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-muted"
              title="Insert a recalled answer or variable"
            >
              <option value="">@ Recall…</option>
              {recallOptions.map((o) => (
                <option key={o.token} value={o.token}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <textarea
          value={field.title}
          onChange={(e) => onSave(field.id, { title: e.target.value })}
          rows={2}
          placeholder="Your question"
          className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink">Description</span>
        <textarea
          value={field.description ?? ""}
          onChange={(e) => onSave(field.id, { description: e.target.value || null })}
          rows={2}
          placeholder="Optional"
          className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        />
      </label>

      {meta.collectsAnswer ? (
        <SettingRow label="Required" htmlFor="required-toggle">
          <Toggle
            id="required-toggle"
            checked={field.required}
            onChange={(v) => onSave(field.id, { required: v })}
          />
        </SettingRow>
      ) : null}

      <hr className="border-line" />

      <TypeSpecific field={field} p={p} setProp={setProp} />
    </div>
  );
}

function TypeSpecific({
  field,
  p,
  setProp,
}: {
  field: FieldDto;
  p: FieldProperties;
  setProp: (patch: Partial<FieldProperties>) => void;
}) {
  switch (field.type) {
    case "multiple_choice":
      return (
        <div className="space-y-4">
          <ChoicesEditor choices={p.choices ?? []} onChange={(choices) => setProp({ choices })} />
          <SettingRow label="Multiple selection">
            <Toggle checked={!!p.allowMultiple} onChange={(v) => setProp({ allowMultiple: v })} />
          </SettingRow>
          <SettingRow label="Randomize order">
            <Toggle checked={!!p.randomize} onChange={(v) => setProp({ randomize: v })} />
          </SettingRow>
          <SettingRow label='Add "Other"'>
            <Toggle checked={!!p.allowOther} onChange={(v) => setProp({ allowOther: v })} />
          </SettingRow>
        </div>
      );
    case "picture_choice":
      return (
        <div className="space-y-4">
          <ChoicesEditor choices={p.choices ?? []} showImage onChange={(choices) => setProp({ choices })} />
          <SettingRow label="Multiple selection">
            <Toggle checked={!!p.allowMultiple} onChange={(v) => setProp({ allowMultiple: v })} />
          </SettingRow>
          <SettingRow label="Show labels">
            <Toggle checked={p.showLabels !== false} onChange={(v) => setProp({ showLabels: v })} />
          </SettingRow>
        </div>
      );
    case "dropdown":
      return (
        <div className="space-y-4">
          <ChoicesEditor choices={p.choices ?? []} onChange={(choices) => setProp({ choices })} />
          <SettingRow label="Alphabetical order">
            <Toggle checked={!!p.alphabetize} onChange={(v) => setProp({ alphabetize: v })} />
          </SettingRow>
        </div>
      );
    case "ranking":
      return (
        <ChoicesEditor label="Items to rank" minCount={2} choices={p.choices ?? []} onChange={(choices) => setProp({ choices })} />
      );
    case "matrix":
      return (
        <div className="space-y-4">
          <ChoicesEditor label="Rows" choices={p.rows ?? []} onChange={(rows) => setProp({ rows })} />
          <ChoicesEditor label="Columns" choices={p.columns ?? []} onChange={(columns) => setProp({ columns })} />
        </div>
      );
    case "short_text":
    case "long_text":
      return (
        <NumberField
          label="Max characters"
          value={p.maxChars ?? null}
          onChange={(v) => setProp({ maxChars: v })}
        />
      );
    case "number":
      return (
        <div className="space-y-3">
          <NumberField label="Minimum" value={p.min ?? null} onChange={(v) => setProp({ min: v })} />
          <NumberField label="Maximum" value={p.max ?? null} onChange={(v) => setProp({ max: v })} />
        </div>
      );
    case "currency":
      return (
        <div className="space-y-3">
          <SelectField
            label="Currency"
            value={(p.currency as string) ?? "USD"}
            options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} (${c.symbol})` }))}
            onChange={(v) => setProp({ currency: v })}
          />
          <SelectField
            label="Decimals"
            value={String(p.decimals ?? 2)}
            options={[{ value: "2", label: "2 (1.00)" }, { value: "0", label: "0 (whole)" }]}
            onChange={(v) => setProp({ decimals: Number(v) as 0 | 2 })}
          />
          <NumberField label="Minimum" value={p.min ?? null} onChange={(v) => setProp({ min: v })} />
          <NumberField label="Maximum" value={p.max ?? null} onChange={(v) => setProp({ max: v })} />
        </div>
      );
    case "date":
      return (
        <SelectField
          label="Format"
          value={(p.format as string) ?? "MMDDYYYY"}
          options={[
            { value: "MMDDYYYY", label: "MM / DD / YYYY" },
            { value: "DDMMYYYY", label: "DD / MM / YYYY" },
            { value: "YYYYMMDD", label: "YYYY / MM / DD" },
          ]}
          onChange={(v) => setProp({ format: v as FieldProperties["format"] })}
        />
      );
    case "rating":
      return (
        <div className="space-y-3">
          <NumberField label="Steps (2–10)" value={(p.steps as number) ?? 5} onChange={(v) => setProp({ steps: clamp(v ?? 5, 2, 10) })} />
          <SelectField
            label="Icon"
            value={(p.icon as string) ?? "star"}
            options={[
              { value: "star", label: "Stars" },
              { value: "heart", label: "Hearts" },
              { value: "thumb", label: "Thumbs" },
            ]}
            onChange={(v) => setProp({ icon: v as FieldProperties["icon"] })}
          />
        </div>
      );
    case "opinion_scale":
      return (
        <div className="space-y-3">
          <NumberField label="Steps (2–11)" value={(p.steps as number) ?? 11} onChange={(v) => setProp({ steps: clamp(v ?? 11, 2, 11) })} />
          <SettingRow label="Start at 1">
            <Toggle checked={!!p.startAtOne} onChange={(v) => setProp({ startAtOne: v })} />
          </SettingRow>
          <div className="grid grid-cols-3 gap-2">
            {(["left", "center", "right"] as const).map((side) => (
              <Input
                key={side}
                placeholder={side}
                value={p.labels?.[side] ?? ""}
                onChange={(e) =>
                  setProp({ labels: { ...(p.labels ?? {}), [side]: e.target.value } })
                }
                className="h-9 text-xs"
              />
            ))}
          </div>
        </div>
      );
    case "slider":
      return (
        <div className="space-y-3">
          <NumberField label="Minimum" value={p.min ?? 0} onChange={(v) => setProp({ min: v ?? 0 })} />
          <NumberField label="Maximum" value={p.max ?? 100} onChange={(v) => setProp({ max: v ?? 100 })} />
          <NumberField label="Step" value={p.step ?? 1} onChange={(v) => setProp({ step: v ?? 1 })} />
          <div className="grid grid-cols-2 gap-2">
            {(["left", "right"] as const).map((side) => (
              <Input
                key={side}
                placeholder={side}
                value={p.labels?.[side] ?? ""}
                onChange={(e) => setProp({ labels: { ...(p.labels ?? {}), [side]: e.target.value } })}
                className="h-9 text-xs"
              />
            ))}
          </div>
        </div>
      );
    case "time":
      return (
        <SettingRow label="24-hour clock">
          <Toggle checked={p.use24Hour ?? true} onChange={(v) => setProp({ use24Hour: v })} />
        </SettingRow>
      );
    case "phone":
      return (
        <Input
          value={(p.defaultCountry as string) ?? "US"}
          maxLength={2}
          onChange={(e) => setProp({ defaultCountry: e.target.value.toUpperCase() } as Partial<FieldProperties>)}
          className="h-9 w-20"
        />
      );
    case "file_upload":
      return (
        <NumberField
          label="Max file size (MB)"
          value={(p.maxFileSizeMb as number) ?? 10}
          onChange={(v) => setProp({ maxFileSizeMb: clamp(v ?? 10, 1, 100) })}
        />
      );
    case "address":
      return (
        <SelectField
          label="Default country"
          value={(p.defaultCountry as string) ?? "US"}
          options={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))}
          onChange={(v) => setProp({ defaultCountry: v })}
        />
      );
    case "legal":
      return (
        <div className="space-y-3">
          <TextProp label="Accept label" value={(p.acceptLabel as string) ?? "I accept"} onChange={(v) => setProp({ acceptLabel: v } as Partial<FieldProperties>)} />
          <TextProp label="Decline label" value={(p.declineLabel as string) ?? "I don't accept"} onChange={(v) => setProp({ declineLabel: v } as Partial<FieldProperties>)} />
        </div>
      );
    case "statement":
      return (
        <div className="space-y-3">
          <TextProp label="Button text" value={(p.buttonText as string) ?? "Continue"} onChange={(v) => setProp({ buttonText: v } as Partial<FieldProperties>)} />
          <SettingRow label="Quotation mark">
            <Toggle checked={p.showQuotationMark !== false} onChange={(v) => setProp({ showQuotationMark: v } as Partial<FieldProperties>)} />
          </SettingRow>
        </div>
      );
    case "question_group":
      return <TextProp label="Button text" value={(p.buttonText as string) ?? "Continue"} onChange={(v) => setProp({ buttonText: v } as Partial<FieldProperties>)} />;
    default:
      return <p className="text-sm text-muted">No extra settings for this question type.</p>;
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <Input
        type="number"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="h-9"
      />
    </label>
  );
}

function TextProp({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="h-9" />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
