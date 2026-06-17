import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  buildRecallValues,
  resolveRecall,
  runFlow,
  validateAnswer,
  type AnswerValue,
  type EndingScreenDto,
  type FieldDto,
  type FlowInput,
  type PublicFormDto,
  type RecallValues,
} from "@qub/shared";
import { cn } from "@/lib/cn";
import { PoweredByBadge } from "@/components/brand/PoweredByBadge";
import { themeAppearanceProps, themeToCssVars, ALIGN_CLASS } from "./theme";
import { useGoogleFont } from "./useGoogleFont";
import { ProgressBar } from "./ProgressBar";
import { QuestionView } from "./QuestionView";
import { ThemeArtwork } from "./ThemeArtwork";

export interface FormFlowHandlers {
  /** Fired once on first interaction (start the partial response). */
  onStart?: () => void;
  /** Fired when a question is actually shown (drop-off reach tracking). */
  onReach?: (fieldRef: string) => void;
  /** Debounced partial save of a single answer. */
  onSaveAnswer?: (fieldRef: string, value: AnswerValue | null) => void;
  /** Finalize; resolves with the ending to show + redirect. */
  onSubmit?: (
    answers: { fieldRef: string; value: AnswerValue }[],
  ) => Promise<{ endingRef: string; redirectUrl: string | null } | void>;
}

const AUTO_ADVANCE: ReadonlySet<FieldDto["type"]> = new Set([
  "yes_no",
  "legal",
  "rating",
  "opinion_scale",
  "nps",
  "dropdown",
]);

function autoAdvances(field: FieldDto): boolean {
  if (field.type === "multiple_choice" || field.type === "picture_choice") {
    return !field.properties.allowMultiple;
  }
  return AUTO_ADVANCE.has(field.type);
}

export function FormFlow({
  form,
  mode,
  handlers = {},
}: {
  form: PublicFormDto;
  mode: "live" | "preview";
  handlers?: FormFlowHandlers;
}) {
  useGoogleFont(form.theme.fontFamily);
  const reduce = useReducedMotion();

  // Build the engine input once per form structure (spec §5.2 logic engine).
  const flowInput = React.useMemo<FlowInput>(
    () => ({
      fields: form.fields.map((f) => ({ ref: f.ref, type: f.type, position: f.position })),
      rules: form.logic.map((r) => ({
        fieldRef: r.fieldRef,
        position: r.position,
        conditions: r.conditions,
        actions: r.actions,
      })),
      variables: form.variables.map((v) => ({
        name: v.name,
        type: v.type,
        defaultValue: v.defaultValue,
      })),
      endingRefs: form.endings.map((e) => e.ref),
    }),
    [form],
  );

  const [onWelcome, setOnWelcome] = React.useState(!!form.welcomeScreen);
  const [pos, setPos] = React.useState(0);
  const [direction, setDirection] = React.useState(1);
  const [answers, setAnswers] = React.useState<Record<string, AnswerValue | null>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [shake, setShake] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const [ending, setEnding] = React.useState<EndingScreenDto | null>(null);
  const startedRef = React.useRef(false);
  const advanceTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Deterministic traversal for the current answers; the jump path is baked in.
  const answersMap = React.useMemo(() => {
    const map = new Map<string, AnswerValue>();
    for (const [ref, v] of Object.entries(answers)) if (v != null) map.set(ref, v);
    return map;
  }, [answers]);
  const flow = React.useMemo(() => runFlow(flowInput, answersMap), [flowInput, answersMap]);

  const path = flow.path;
  const clampedPos = Math.min(pos, Math.max(0, path.length - 1));
  const currentRef = path[clampedPos];
  const currentField = currentRef ? form.fields.find((f) => f.ref === currentRef) : undefined;

  // Recall/piping: resolve @ref and {{ref}} against earlier answers + variables.
  const recallValues = React.useMemo(
    () => buildRecallValues(answersMap, currentRef ? flow.varsAt[currentRef] ?? flow.variables : flow.variables),
    [answersMap, flow, currentRef],
  );

  const handlersRef = React.useRef(handlers);
  handlersRef.current = handlers;

  React.useEffect(() => {
    if (onWelcome || ending || !currentRef) return;
    handlersRef.current.onReach?.(currentRef);
  }, [currentRef, onWelcome, ending]);

  const markStarted = React.useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    handlers.onStart?.();
  }, [handlers]);

  const setAnswer = React.useCallback(
    (field: FieldDto, value: AnswerValue | null) => {
      markStarted();
      setAnswers((prev) => ({ ...prev, [field.ref]: value }));
      setError(null);
      handlers.onSaveAnswer?.(field.ref, value);
    },
    [handlers, markStarted],
  );

  const doSubmit = React.useCallback(async () => {
    setSubmitting(true);
    try {
      const payload = Object.entries(answers)
        .filter(([, v]) => v != null)
        .map(([fieldRef, value]) => ({ fieldRef, value: value as AnswerValue }));
      const result = await handlers.onSubmit?.(payload);
      // Server authoritatively resolves the ending; fall back to the client flow.
      const ref = result && "endingRef" in result ? result.endingRef : flow.endingRef;
      const chosen = form.endings.find((e) => e.ref === ref) ?? form.endings[0] ?? null;
      setEnding(chosen);
      if (result && result.redirectUrl && mode === "live") {
        const seconds = chosen?.properties.autoRedirectSeconds ?? 0;
        setTimeout(() => (window.location.href = result.redirectUrl!), seconds * 1000);
      }
    } finally {
      setSubmitting(false);
    }
  }, [answers, flow.endingRef, form.endings, handlers, mode]);

  // Advance out of the current question: validate, then submit if this is the
  // last step of the (recomputed) path, otherwise move one step forward.
  const goNextRef = React.useRef<() => void>(() => {});
  goNextRef.current = () => {
    if (!currentField) return;
    const value = answers[currentField.ref] ?? null;
    const result = validateAnswer(currentField.type, currentField.properties, currentField.required, value);
    if (!result.ok) {
      setError(result.message);
      setShake((s) => s + 1);
      return;
    }
    if (clampedPos >= path.length - 1) {
      void doSubmit();
      return;
    }
    setDirection(1);
    setError(null);
    setPos(clampedPos + 1);
  };

  const handleNext = React.useCallback(() => {
    if (onWelcome) {
      markStarted();
      setDirection(1);
      setError(null);
      if (path.length === 0) return void doSubmit();
      setOnWelcome(false);
      return;
    }
    goNextRef.current();
  }, [onWelcome, markStarted, path.length, doSubmit]);

  const handlePrev = React.useCallback(() => {
    if (ending) return;
    if (onWelcome) return;
    if (clampedPos > 0) {
      setDirection(-1);
      setError(null);
      setPos(clampedPos - 1);
    } else if (form.welcomeScreen) {
      setDirection(-1);
      setOnWelcome(true);
    }
  }, [ending, onWelcome, clampedPos, form.welcomeScreen]);

  // Auto-advance after a single-select answer (Typeform feel).
  const onAnswerChange = React.useCallback(
    (field: FieldDto, value: AnswerValue | null) => {
      setAnswer(field, value);
      if (value != null && autoAdvances(field)) {
        clearTimeout(advanceTimer.current);
        advanceTimer.current = setTimeout(() => goNextRef.current(), 350);
      }
    },
    [setAnswer],
  );

  // Keyboard: Enter advances; letter/digit keys select; ↑/↓ navigate.
  const onKeyDown = React.useCallback(
    (e: React.KeyboardEvent) => {
      if (ending) return;
      const target = e.target as HTMLElement;
      const isTextarea = target.tagName === "TEXTAREA";
      if (e.key === "Enter") {
        if (isTextarea && e.shiftKey) return; // allow newline in long text
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.key === "ArrowDown" && !isTextarea) {
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.key === "ArrowUp" && !isTextarea) {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (onWelcome || !currentField) return;
      const field = currentField;
      const isInput = target.tagName === "INPUT" || isTextarea || target.tagName === "SELECT";
      if (isInput) return;
      const key = e.key.toLowerCase();

      if (field.type === "yes_no") {
        if (key === "y") onAnswerChange(field, { boolean: true });
        if (key === "n") onAnswerChange(field, { boolean: false });
      } else if (field.type === "multiple_choice" || field.type === "picture_choice") {
        const idx = "abcdefghijklmnopqrstuvwxyz".indexOf(key);
        const choice = field.properties.choices?.[idx];
        if (choice) {
          const label = choice.label || `Choice ${idx + 1}`;
          const existing = answers[field.ref];
          const cur = existing && "choices" in existing ? existing.choices.labels : [];
          if (field.properties.allowMultiple) {
            const labels = cur.includes(label)
              ? cur.filter((l) => l !== label)
              : [...cur, label];
            setAnswer(field, labels.length ? { choices: { labels } } : null);
          } else {
            onAnswerChange(field, { choices: { labels: [label] } });
          }
        }
      } else if (field.type === "rating" || field.type === "opinion_scale" || field.type === "nps") {
        const n = Number(e.key);
        if (!Number.isNaN(n)) onAnswerChange(field, { number: n });
      }
    },
    [answers, currentField, ending, handleNext, handlePrev, onAnswerChange, onWelcome, setAnswer],
  );

  React.useEffect(() => {
    containerRef.current?.focus();
  }, [clampedPos, onWelcome]);

  React.useEffect(() => () => clearTimeout(advanceTimer.current), []);

  const showProgress = form.settings.showProgressBar && !onWelcome && !ending && !!currentField;

  // Slide variants; reduced motion → crossfade (spec §5.2 a11y).
  const variants = {
    enter: (dir: number) => ({ y: reduce ? 0 : dir > 0 ? "60%" : "-60%", opacity: 0 }),
    center: { y: 0, opacity: 1 },
    exit: (dir: number) => ({ y: reduce ? 0 : dir > 0 ? "-60%" : "60%", opacity: 0 }),
  };

  const animKey = ending ? "ending" : onWelcome ? "welcome" : currentRef ?? "empty";

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="relative h-full w-full overflow-hidden outline-none"
      style={themeToCssVars(form.theme)}
      {...themeAppearanceProps(form.theme)}
    >
      <ThemeArtwork theme={form.theme} />
      {showProgress ? (
        <ProgressBar
          current={clampedPos + 1}
          total={path.length}
          style={form.settings.progressStyle}
        />
      ) : null}

      {/* Creator's logo: top-center, present on welcome/question/ending alike. */}
      {form.settings.brandLogoUrl ? (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
          <img
            src={form.settings.brandLogoUrl}
            alt={`${form.title} logo`}
            className="max-h-9 max-w-[180px] object-contain sm:max-h-11"
          />
        </div>
      ) : null}

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={animKey}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: reduce ? 0.15 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 flex items-center justify-center overflow-y-auto px-5 pb-24 pt-16 sm:px-8 sm:py-20 lg:px-10"
        >
          <motion.div
            key={shake}
            animate={error ? { x: [0, -10, 10, -6, 6, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="q-theme-surface w-full"
          >
            {ending ? (
              <EndingScreen
                ending={ending}
                align={form.theme.alignment}
                recall={buildRecallValues(answersMap, flow.variables)}
              />
            ) : onWelcome ? (
              <WelcomeScreen form={form} onStart={handleNext} />
            ) : currentField ? (
              <div>
                <QuestionView
                  field={currentField}
                  index={clampedPos}
                  theme={form.theme}
                  value={answers[currentField.ref] ?? null}
                  onChange={(v) => onAnswerChange(currentField, v)}
                  onSubmit={handleNext}
                  showSubmit={!submitting}
                  recall={recallValues}
                />
                {error ? (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="mx-auto mt-3 max-w-2xl text-sm font-medium text-red-500"
                  >
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation arrows (bottom-right) */}
      {form.settings.navigationArrows && !ending ? (
        <div className="absolute bottom-[max(.75rem,env(safe-area-inset-bottom))] right-3 z-20 flex overflow-hidden rounded-lg shadow-md sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:right-4">
          <NavArrow disabled={onWelcome && !form.welcomeScreen} onClick={handlePrev}>
            <ChevronUp className="h-5 w-5" />
          </NavArrow>
          <NavArrow disabled={onWelcome ? false : clampedPos >= path.length - 1 && !currentField} onClick={handleNext}>
            <ChevronDown className="h-5 w-5" />
          </NavArrow>
        </div>
      ) : null}

      <div className="absolute bottom-[max(.75rem,env(safe-area-inset-bottom))] left-3 z-20 sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-4">
        <PoweredByBadge show={form.settings.showQubFormsBranding} />
      </div>
    </div>
  );
}

function NavArrow({
  disabled,
  onClick,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center disabled:opacity-40"
      style={{ background: "var(--q-button)", color: "var(--q-button-text)" }}
    >
      {children}
    </button>
  );
}

function WelcomeScreen({ form, onStart }: { form: PublicFormDto; onStart: () => void }) {
  const w = form.welcomeScreen!;
  return (
    <div className={cn("mx-auto flex max-w-xl flex-col gap-5", ALIGN_CLASS[form.theme.alignment])}>
      <h1 className="text-3xl font-medium leading-tight tracking-[-0.035em] sm:text-5xl" style={{ color: "var(--q-question)" }}>
        {w.title}
      </h1>
      {w.description ? (
        <p className="text-base leading-7 opacity-70 sm:text-lg" style={{ color: "var(--q-question)" }}>
          {w.description}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onStart}
        className="q-theme-button min-h-12 self-start rounded-[var(--q-radius)] px-6 py-3 text-base font-semibold sm:text-lg"
      >
        {w.buttonText}
      </button>
    </div>
  );
}

function EndingScreen({
  ending,
  align,
  recall,
}: {
  ending: EndingScreenDto;
  align: "left" | "center";
  recall: RecallValues;
}) {
  const title = resolveRecall(ending.title, recall);
  const description = ending.description ? resolveRecall(ending.description, recall) : null;
  return (
    <div className={cn("mx-auto flex max-w-xl flex-col gap-5", ALIGN_CLASS[align])}>
      <h1 className="text-3xl font-medium tracking-[-0.035em] sm:text-5xl" style={{ color: "var(--q-question)" }}>
        {title}
      </h1>
      {description ? (
        <p className="text-base leading-7 opacity-70 sm:text-lg" style={{ color: "var(--q-question)" }}>
          {description}
        </p>
      ) : null}
      {ending.properties.showButton !== false && ending.properties.buttonLink ? (
        <a
          href={ending.properties.buttonLink}
          className="q-theme-button self-start rounded-[var(--q-radius)] px-6 py-3 font-semibold"
        >
          {ending.buttonText}
        </a>
      ) : null}
    </div>
  );
}
