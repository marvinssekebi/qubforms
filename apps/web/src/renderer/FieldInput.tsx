import * as React from "react";
import { Heart, Loader2, Star, ThumbsUp, UploadCloud, X } from "lucide-react";
import type { AnswerValue, FieldDto } from "@qub/shared";
import { CURRENCIES, COUNTRIES } from "@qub/shared";
import { cn } from "@/lib/cn";
import { uploadFile } from "@/lib/upload";

export interface FieldInputProps {
  field: FieldDto;
  value: AnswerValue | null;
  onChange: (v: AnswerValue | null) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** Themed pill button used by choice-style fields. */
function OptionButton({
  selected,
  badge,
  onClick,
  children,
  disabled,
}: {
  selected: boolean;
  badge?: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "q-theme-choice flex min-h-12 w-full items-center gap-3 rounded-[var(--q-radius)] px-3 py-3 text-left font-medium transition-all sm:px-4 sm:py-3.5",
        selected
          ? "q-theme-choice-selected"
          : "",
      )}
    >
      {badge ? (
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold"
          style={{ borderColor: "var(--q-answer)", color: "var(--q-answer)" }}
        >
          {badge}
        </span>
      ) : null}
      <span className="flex-1">{children}</span>
    </button>
  );
}

const inputClass =
  "w-full min-w-0 border-0 border-b-2 bg-transparent pb-3 text-xl font-medium outline-none placeholder:font-normal placeholder:opacity-35 focus:border-[var(--q-answer)] sm:text-3xl";
const inputStyle = { borderColor: "var(--q-answer)", color: "var(--q-question)" } as React.CSSProperties;

/** Dispatch to the right input control for a field's type. */
export function FieldInput(props: FieldInputProps) {
  const { field } = props;
  switch (field.type) {
    case "multiple_choice":
    case "picture_choice":
      return <ChoiceInput {...props} picture={field.type === "picture_choice"} />;
    case "yes_no":
      return <YesNoInput {...props} />;
    case "dropdown":
      return <DropdownInput {...props} />;
    case "short_text":
    case "website":
    case "email":
    case "phone":
      return <TextLikeInput {...props} />;
    case "long_text":
      return <LongTextInput {...props} />;
    case "number":
      return <NumberInput {...props} />;
    case "currency":
      return <CurrencyInput {...props} />;
    case "date":
      return <DateInput {...props} />;
    case "time":
      return <TimeInput {...props} />;
    case "rating":
      return <RatingInput {...props} />;
    case "opinion_scale":
    case "nps":
      return <ScaleInput {...props} />;
    case "slider":
      return <SliderInput {...props} />;
    case "ranking":
      return <RankingInput {...props} />;
    case "matrix":
      return <MatrixInput {...props} />;
    case "file_upload":
      return <FileInput {...props} />;
    case "address":
      return <AddressInput {...props} />;
    case "legal":
      return <LegalInput {...props} />;
    case "signature":
      return <SignatureInput {...props} />;
    case "statement":
    case "question_group":
      return null;
    default:
      return null;
  }
}

function ChoiceInput({ field, value, onChange, disabled, picture }: FieldInputProps & { picture?: boolean }) {
  const choices = field.properties.choices ?? [];
  const allowMultiple = field.properties.allowMultiple ?? false;
  const selected = value && "choices" in value ? value.choices.labels : [];

  function toggle(label: string) {
    let labels: string[];
    if (allowMultiple) {
      labels = selected.includes(label) ? selected.filter((l) => l !== label) : [...selected, label];
    } else {
      labels = [label];
    }
    onChange(labels.length ? { choices: { labels } } : null);
  }

  if (picture) {
    return (
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
        {choices.map((c, i) => (
          <button
            key={c.id}
            type="button"
            disabled={disabled}
            onClick={() => toggle(c.label || `Option ${i + 1}`)}
            className={cn(
              "overflow-hidden rounded-[var(--q-radius)] border-2",
              selected.includes(c.label || `Option ${i + 1}`)
                ? "border-[var(--q-answer)]"
                : "border-[var(--q-answer)]/30",
            )}
          >
            <div className="flex aspect-video items-center justify-center bg-black/5">
              {c.imageUrl ? (
                <img src={c.imageUrl} alt={c.label} className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs opacity-40">No image</span>
              )}
            </div>
            {field.properties.showLabels !== false ? (
              <div className="px-2 py-1.5 text-sm">{c.label || `Option ${i + 1}`}</div>
            ) : null}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {choices.map((c, i) => {
        const label = c.label || `Choice ${i + 1}`;
        return (
          <OptionButton
            key={c.id}
            badge={LETTERS[i]}
            selected={selected.includes(label)}
            onClick={() => toggle(label)}
            disabled={disabled}
          >
            {label}
          </OptionButton>
        );
      })}
      {field.properties.allowOther ? (
        <OptionButton badge={LETTERS[choices.length]} selected={false} onClick={() => undefined} disabled={disabled}>
          Other…
        </OptionButton>
      ) : null}
    </div>
  );
}

function YesNoInput({ value, onChange, disabled }: FieldInputProps) {
  const v = value && "boolean" in value ? value.boolean : null;
  return (
    <div className="flex flex-col gap-2">
      <OptionButton badge="Y" selected={v === true} onClick={() => onChange({ boolean: true })} disabled={disabled}>
        Yes
      </OptionButton>
      <OptionButton badge="N" selected={v === false} onClick={() => onChange({ boolean: false })} disabled={disabled}>
        No
      </OptionButton>
    </div>
  );
}

function DropdownInput({ field, value, onChange, disabled }: FieldInputProps) {
  let choices = field.properties.choices ?? [];
  if (field.properties.alphabetize) {
    choices = [...choices].sort((a, b) => a.label.localeCompare(b.label));
  }
  const v = value && "choices" in value ? value.choices.labels[0] ?? "" : "";
  return (
    <select
      disabled={disabled}
      value={v}
      onChange={(e) => onChange(e.target.value ? { choices: { labels: [e.target.value] } } : null)}
      className="w-full rounded-[var(--q-radius)] border-2 bg-transparent p-3 text-lg outline-none"
      style={inputStyle}
    >
      <option value="">Type or select an option…</option>
      {choices.map((c, i) => (
        <option key={c.id} value={c.label || `Choice ${i + 1}`}>
          {c.label || `Choice ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

function TextLikeInput({ field, value, onChange, disabled, autoFocus }: FieldInputProps) {
  const type =
    field.type === "email" ? "email" : field.type === "website" ? "url" : field.type === "phone" ? "tel" : "text";
  const v = value && "text" in value ? value.text : value && "email" in value ? value.email : value && "url" in value ? value.url : value && "phone" in value ? value.phone : "";
  const placeholder =
    field.type === "email" ? "name@example.com" : field.type === "website" ? "https://" : field.type === "phone" ? "+1 555 000 0000" : "Type your answer here…";
  return (
    <input
      type={type}
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      maxLength={field.properties.maxChars ?? undefined}
      placeholder={placeholder}
      onChange={(e) => {
        const text = e.target.value;
        if (!text) return onChange(null);
        if (field.type === "email") onChange({ email: text });
        else if (field.type === "website") onChange({ url: text });
        else if (field.type === "phone") onChange({ phone: text });
        else onChange({ text });
      }}
      className={inputClass}
      style={inputStyle}
    />
  );
}

function LongTextInput({ field, value, onChange, disabled, autoFocus }: FieldInputProps) {
  const v = value && "text" in value ? value.text : "";
  return (
    <textarea
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      rows={3}
      maxLength={field.properties.maxChars ?? undefined}
      placeholder="Type your answer here… (Shift + Enter for a new line)"
      onChange={(e) => onChange(e.target.value ? { text: e.target.value } : null)}
      className={cn(inputClass, "resize-none")}
      style={inputStyle}
    />
  );
}

function NumberInput({ field, value, onChange, disabled, autoFocus }: FieldInputProps) {
  const v = value && "number" in value ? String(value.number) : "";
  return (
    <input
      type="number"
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      min={field.properties.min ?? undefined}
      max={field.properties.max ?? undefined}
      placeholder="Type a number…"
      onChange={(e) => onChange(e.target.value === "" ? null : { number: Number(e.target.value) })}
      className={inputClass}
      style={inputStyle}
    />
  );
}

function CurrencyInput({ field, value, onChange, disabled, autoFocus }: FieldInputProps) {
  const symbol = CURRENCIES.find((c) => c.code === field.properties.currency)?.symbol ?? "$";
  const decimals = field.properties.decimals ?? 2;
  const v = value && "number" in value ? String(value.number) : "";
  return (
    <div className="flex items-baseline gap-2 text-2xl" style={{ color: "var(--q-question)" }}>
      <span style={{ color: "var(--q-answer)" }}>{symbol}</span>
      <input
        type="number"
        inputMode="decimal"
        autoFocus={autoFocus}
        disabled={disabled}
        value={v}
        min={0}
        step={decimals === 0 ? 1 : 0.01}
        placeholder="0"
        onChange={(e) => onChange(e.target.value === "" ? null : { number: Number(e.target.value) })}
        className={inputClass}
        style={inputStyle}
      />
    </div>
  );
}

function DateInput({ value, onChange, disabled, autoFocus }: FieldInputProps) {
  const v = value && "date" in value ? value.date : "";
  return (
    <input
      type="date"
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      onChange={(e) => onChange(e.target.value ? { date: e.target.value } : null)}
      className="rounded-[var(--q-radius)] border-2 bg-transparent p-3 text-lg outline-none"
      style={inputStyle}
    />
  );
}

function TimeInput({ value, onChange, disabled, autoFocus }: FieldInputProps) {
  const v = value && "time" in value ? value.time : "";
  return (
    <input
      type="time"
      autoFocus={autoFocus}
      disabled={disabled}
      value={v}
      onChange={(e) => onChange(e.target.value ? { time: e.target.value } : null)}
      className="rounded-[var(--q-radius)] border-2 bg-transparent p-3 text-lg outline-none"
      style={inputStyle}
    />
  );
}

function RatingInput({ field, value, onChange, disabled }: FieldInputProps) {
  const steps = field.properties.steps ?? 5;
  const icon = field.properties.icon ?? "star";
  const current = value && "number" in value ? value.number : 0;
  const Icon = icon === "heart" ? Heart : icon === "thumb" ? ThumbsUp : Star;
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: steps }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={`${n}`}
          onClick={() => onChange({ number: n })}
        >
          <Icon
            className="h-8 w-8 transition-transform hover:scale-110 sm:h-9 sm:w-9"
            style={{ color: "var(--q-answer)" }}
            fill={n <= current ? "var(--q-answer)" : "transparent"}
          />
        </button>
      ))}
    </div>
  );
}

function ScaleInput({ field, value, onChange, disabled }: FieldInputProps) {
  const isNps = field.type === "nps";
  const steps = isNps ? 11 : field.properties.steps ?? 11;
  const startAtOne = !isNps && (field.properties.startAtOne ?? false);
  const start = isNps ? 0 : startAtOne ? 1 : 0;
  const nums = Array.from({ length: steps }, (_, i) => start + i);
  const current = value && "number" in value ? value.number : null;
  const labels = field.properties.labels;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange({ number: n })}
            className={cn(
              "h-10 w-10 rounded-[var(--q-radius)] border-2 text-sm font-semibold transition-colors sm:h-11 sm:w-11",
              current === n ? "text-[var(--q-button-text)]" : "",
            )}
            style={{
              borderColor: "var(--q-answer)",
              background: current === n ? "var(--q-answer)" : "transparent",
              color: current === n ? "var(--q-button-text)" : "var(--q-question)",
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {labels && (labels.left || labels.center || labels.right) ? (
        <div className="mt-2 flex justify-between text-xs opacity-70">
          <span>{labels.left}</span>
          <span>{labels.center}</span>
          <span>{labels.right}</span>
        </div>
      ) : isNps ? (
        <div className="mt-2 flex justify-between text-xs opacity-70">
          <span>Not at all likely</span>
          <span>Extremely likely</span>
        </div>
      ) : null}
    </div>
  );
}

function SliderInput({ field, value, onChange, disabled }: FieldInputProps) {
  const min = field.properties.min ?? 0;
  const max = field.properties.max ?? 100;
  const step = field.properties.step ?? 1;
  const current = value && "number" in value ? value.number : Math.round((min + max) / 2);
  const labels = field.properties.labels;
  return (
    <div className="w-full">
      <div className="mb-2 text-3xl font-bold" style={{ color: "var(--q-answer)" }}>{current}</div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        disabled={disabled}
        onChange={(e) => onChange({ number: Number(e.target.value) })}
        className="w-full accent-[var(--q-answer)]"
      />
      {labels && (labels.left || labels.right) ? (
        <div className="mt-1 flex justify-between text-xs opacity-70">
          <span>{labels.left}</span>
          <span>{labels.right}</span>
        </div>
      ) : null}
    </div>
  );
}

function RankingInput({ field, value, onChange, disabled }: FieldInputProps) {
  const choices = field.properties.choices ?? [];
  const order = value && "ranking" in value ? value.ranking : choices.map((c) => c.label);
  function move(idx: number, dir: -1 | 1) {
    const next = [...order];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j]!, next[idx]!];
    onChange({ ranking: next });
  }
  return (
    <div className="flex flex-col gap-2">
      {order.map((label, i) => (
        <div
          key={label}
          className="flex items-center gap-3 rounded-[var(--q-radius)] border-2 px-4 py-3"
          style={{ borderColor: "var(--q-answer)" }}
        >
          <span className="font-semibold" style={{ color: "var(--q-answer)" }}>{i + 1}</span>
          <span className="flex-1">{label}</span>
          <div className="flex flex-col">
            <button type="button" disabled={disabled || i === 0} onClick={() => move(i, -1)} className="text-xs disabled:opacity-30">▲</button>
            <button type="button" disabled={disabled || i === order.length - 1} onClick={() => move(i, 1)} className="text-xs disabled:opacity-30">▼</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function MatrixInput({ field, value, onChange, disabled }: FieldInputProps) {
  const rows = field.properties.rows ?? [];
  const columns = field.properties.columns ?? [];
  const selected = value && "matrix" in value ? value.matrix : {};
  function pick(rowId: string, colId: string) {
    onChange({ matrix: { ...selected, [rowId]: colId } });
  }
  return (
    <div className="w-full overflow-x-auto pb-2">
      <table className="w-full min-w-[32rem] text-sm">
      <thead>
        <tr>
          <th />
          {columns.map((c) => (
            <th key={c.id} className="p-2 text-center font-medium">{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-t" style={{ borderColor: "var(--q-answer)" }}>
            <td className="p-2 font-medium">{r.label}</td>
            {columns.map((c) => (
              <td key={c.id} className="p-2 text-center">
                <input
                  type="radio"
                  name={`matrix-${field.id}-${r.id}`}
                  disabled={disabled}
                  checked={selected[r.id] === c.id}
                  onChange={() => pick(r.id, c.id)}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      </table>
    </div>
  );
}

function FileInput({ field, value, onChange, disabled }: FieldInputProps) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const maxMb = field.properties.maxFileSizeMb ?? 10;
  const current = value && "fileUrl" in value ? value : null;

  async function handleFile(file: File) {
    setError(null);
    if (file.size > maxMb * 1024 * 1024) {
      setError(`File must be under ${maxMb} MB.`);
      return;
    }
    setUploading(true);
    try {
      // Real upload to storage (spec §5.1) — the answer stores the served URL.
      const result = await uploadFile(file);
      onChange({ fileUrl: result.url, fileName: result.fileName, sizeBytes: result.sizeBytes });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  if (current?.fileUrl) {
    return (
      <div
        className="flex items-center gap-3 rounded-[var(--q-radius)] border-2 px-4 py-3"
        style={{ borderColor: "var(--q-answer)" }}
      >
        <a
          href={current.fileUrl}
          target="_blank"
          rel="noreferrer"
          className="flex-1 truncate underline"
          style={{ color: "var(--q-question)" }}
        >
          {current.fileName}
        </a>
        <button
          type="button"
          aria-label="Remove file"
          disabled={disabled}
          onClick={() => onChange(null)}
          style={{ color: "var(--q-answer)" }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <label
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--q-radius)] border-2 border-dashed p-5 text-center text-sm sm:p-8"
        style={{ borderColor: "var(--q-answer)", color: "var(--q-question)" }}
      >
        {uploading ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--q-answer)" }} />
            <span className="opacity-70">Uploading…</span>
          </>
        ) : (
          <>
            <UploadCloud className="h-6 w-6" style={{ color: "var(--q-answer)" }} />
            <span className="opacity-70">Click to upload (max {maxMb} MB)</span>
          </>
        )}
        <input
          type="file"
          disabled={disabled || uploading}
          className="hidden"
          accept={field.properties.acceptedFileTypes?.join(",")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
      </label>
      {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
    </div>
  );
}

function AddressInput({ field, value, onChange, disabled }: FieldInputProps) {
  const a = value && "address" in value ? value.address : null;
  const defaultCountry = (field.properties.defaultCountry as string) ?? "US";
  const cur = a ?? { line1: "", line2: "", city: "", state: "", postalCode: "", country: defaultCountry };
  const set = (patch: Partial<typeof cur>) => onChange({ address: { ...cur, ...patch } });
  const fieldCls = "w-full rounded-[var(--q-radius)] border-2 bg-transparent p-2.5 text-base outline-none";
  return (
    <div className="flex flex-col gap-2" style={inputStyle}>
      <input className={fieldCls} style={inputStyle} placeholder="Address line 1" value={cur.line1} disabled={disabled} onChange={(e) => set({ line1: e.target.value })} />
      <input className={fieldCls} style={inputStyle} placeholder="Address line 2 (optional)" value={cur.line2 ?? ""} disabled={disabled} onChange={(e) => set({ line2: e.target.value })} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={fieldCls} style={inputStyle} placeholder="City" value={cur.city} disabled={disabled} onChange={(e) => set({ city: e.target.value })} />
        <input className={fieldCls} style={inputStyle} placeholder="State / Region" value={cur.state} disabled={disabled} onChange={(e) => set({ state: e.target.value })} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={fieldCls} style={inputStyle} placeholder="Postal code" value={cur.postalCode} disabled={disabled} onChange={(e) => set({ postalCode: e.target.value })} />
        <select className={fieldCls} style={inputStyle} value={cur.country} disabled={disabled} onChange={(e) => set({ country: e.target.value })}>
          {COUNTRIES.map((c) => (<option key={c.code} value={c.code}>{c.name}</option>))}
        </select>
      </div>
    </div>
  );
}

function SignatureInput({ value, onChange, disabled }: FieldInputProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawing = React.useRef(false);
  const dirty = React.useRef(false);
  const [uploading, setUploading] = React.useState(false);
  const current = value && "fileUrl" in value ? value : null;

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    drawing.current = true;
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    ctx.lineTo(x, y);
    ctx.stroke();
    dirty.current = true;
  }
  async function end() {
    if (!drawing.current) return;
    drawing.current = false;
    if (!dirty.current) return;
    const blob: Blob | null = await new Promise((res) => canvasRef.current!.toBlob(res, "image/png"));
    if (!blob) return;
    setUploading(true);
    try {
      const file = new File([blob], "signature.png", { type: "image/png" });
      const result = await uploadFile(file);
      onChange({ fileUrl: result.url, fileName: result.fileName, sizeBytes: result.sizeBytes });
    } finally {
      setUploading(false);
    }
  }
  function clear() {
    const c = canvasRef.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    dirty.current = false;
    onChange(null);
  }
  return (
    <div className="w-full">
      <canvas
        ref={canvasRef}
        width={480}
        height={180}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="w-full touch-none rounded-[var(--q-radius)] border-2 bg-white"
        style={{ borderColor: "var(--q-answer)" }}
      />
      <div className="mt-2 flex items-center gap-3 text-sm">
        <button type="button" onClick={clear} disabled={disabled} style={{ color: "var(--q-answer)" }}>Clear</button>
        {uploading ? <span className="opacity-70">Saving…</span> : current ? <span className="opacity-70">Saved ✓</span> : null}
      </div>
    </div>
  );
}

function LegalInput({ field, value, onChange, disabled }: FieldInputProps) {
  const v = value && "boolean" in value ? value.boolean : null;
  return (
    <div className="flex flex-col gap-2">
      <OptionButton badge="I" selected={v === true} onClick={() => onChange({ boolean: true })} disabled={disabled}>
        {field.properties.acceptLabel ?? "I accept"}
      </OptionButton>
      <OptionButton badge="O" selected={v === false} onClick={() => onChange({ boolean: false })} disabled={disabled}>
        {field.properties.declineLabel ?? "I don't accept"}
      </OptionButton>
    </div>
  );
}
