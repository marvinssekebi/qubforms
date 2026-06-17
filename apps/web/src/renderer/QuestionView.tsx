import { CornerDownLeft } from "lucide-react";
import type { AnswerValue, FieldDto, RecallValues, ThemeDto } from "@qub/shared";
import { FIELD_REGISTRY, resolveRecall } from "@qub/shared";
import { cn } from "@/lib/cn";
import { ALIGN_CLASS } from "./theme";
import { FieldInput } from "./FieldInput";

/**
 * Renders a single question exactly as respondents see it. The builder's center
 * pane and the public renderer both use this component — the single source of
 * truth for question rendering (spec §5.3, §7).
 */
export function QuestionView({
  field,
  index,
  theme,
  value,
  onChange,
  onSubmit,
  showSubmit = true,
  recall,
}: {
  field: FieldDto;
  index: number;
  theme: ThemeDto;
  value: AnswerValue | null;
  onChange: (v: AnswerValue | null) => void;
  onSubmit?: () => void;
  showSubmit?: boolean;
  /** Recall/piping lookup; substitutes @ref / {{ref}} in title & description. */
  recall?: RecallValues;
}) {
  const meta = FIELD_REGISTRY[field.type];
  const isStatement = field.type === "statement";
  const isGroup = field.type === "question_group";
  const title = recall ? resolveRecall(field.title, recall) : field.title;
  const description =
    field.description && recall ? resolveRecall(field.description, recall) : field.description;

  return (
    <div className={cn("mx-auto flex w-full max-w-2xl flex-col gap-5 sm:gap-7", ALIGN_CLASS[theme.alignment])}>
      <div className="w-full">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium" style={{ color: "var(--q-answer)" }}>
          {meta.collectsAnswer ? (
            <>
              <span>{index + 1}</span>
              <span>→</span>
            </>
          ) : null}
        </div>
        <h2 className="text-[1.75rem] font-medium leading-[1.18] tracking-[-0.035em] sm:text-[2.6rem]" style={{ color: "var(--q-question)" }}>
          {title || <span className="opacity-40">Your question here…</span>}
          {field.required ? <span style={{ color: "var(--q-answer)" }}> *</span> : null}
        </h2>
        {description ? (
          <p className="mt-3 text-base leading-6 opacity-65 sm:text-lg sm:leading-7" style={{ color: "var(--q-question)" }}>
            {description}
          </p>
        ) : null}
      </div>

      {!isStatement && !isGroup ? (
        <div className="w-full">
          <FieldInput field={field} value={value} onChange={onChange} autoFocus={false} />
        </div>
      ) : null}

      {showSubmit ? (
        <div className="mt-1 flex flex-wrap items-center gap-3 sm:mt-2">
          <button
            type="button"
            onClick={onSubmit}
            className="q-theme-button min-h-12 rounded-[var(--q-radius)] px-6 py-3 font-semibold transition active:translate-y-0"
          >
            {isStatement || isGroup
              ? field.properties.buttonText ?? "Continue"
              : "OK"}
          </button>
          <span className="hidden items-center gap-1 text-sm opacity-60 sm:flex" style={{ color: "var(--q-question)" }}>
            press <strong>Enter</strong> <CornerDownLeft className="h-3.5 w-3.5" />
          </span>
        </div>
      ) : null}
    </div>
  );
}
