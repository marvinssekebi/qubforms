import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, CornerDownLeft, Sparkles } from "lucide-react";
import { BRAND_TAGLINE } from "@qub/shared";
import { buttonVariants } from "@/components/ui/button";
import { MarketingHeader } from "@/components/app/MarketingHeader";
import { useTemplates } from "@/features/templates/hooks";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const HIGHLIGHTS = [
  {
    number: "01",
    title: "One question at a time",
    body: "Turn long surveys into calm, focused conversations that keep people moving.",
  },
  {
    number: "02",
    title: "Logic that branches",
    body: "Personalize every path with visual rules, scoring, jumps, and answer recall.",
  },
  {
    number: "03",
    title: "Answers in real time",
    body: "Watch responses land live, see drop-off funnels, and export clean CSVs.",
  },
];

function LandingPage() {
  return (
    <div className="min-h-full overflow-hidden">
      <MarketingHeader />

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:pb-32 lg:pt-20">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 text-xs font-semibold text-muted shadow-sm backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-brand" />
              {BRAND_TAGLINE}
            </span>
            <h1 className="mt-7 max-w-3xl text-[clamp(3rem,15vw,6.8rem)] font-semibold leading-[0.91] tracking-[-0.065em] text-ink">
              Ask better.
              <br />
              Learn <span className="text-brand">more.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-muted sm:text-xl">
              Build forms that feel like conversations. Beautiful by default,
              powerful when you need them, and easy for everyone to answer.
            </p>
            <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Link to="/signup" className={`w-full sm:w-auto ${buttonVariants({ variant: "brand", size: "lg" })}`}>
                Start building free <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/templates" className={`w-full sm:w-auto ${buttonVariants({ variant: "ghost", size: "lg" })}`}>
                Explore templates
              </Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-muted">
              <Check className="h-4 w-4 text-brand" /> No credit card required
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:mr-0">
            <div className="absolute -inset-16 -z-10 rounded-full bg-brand-100/80 blur-3xl" />
            <div className="rotate-[1deg] rounded-[26px] border border-black/10 bg-[#d9f26a] p-2.5 shadow-[0_28px_70px_rgba(31,31,29,.16)] sm:rotate-[1.5deg] sm:rounded-[32px] sm:p-3 sm:shadow-[0_40px_100px_rgba(31,31,29,.18)]">
              <div className="flex min-h-[410px] flex-col rounded-[20px] bg-[#f8f7f2] p-6 sm:min-h-[540px] sm:rounded-[24px] sm:p-11">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold tracking-tight">Qub-Forms</span>
                  <span className="rounded-full bg-black/[0.06] px-3 py-1 text-xs font-semibold">
                    1 of 3
                  </span>
                </div>
                <div className="my-auto py-12">
                  <p className="mb-4 text-sm font-semibold text-brand">01 →</p>
                  <h2 className="max-w-md text-2xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
                    What would make your next project feel like a win?
                  </h2>
                  <div className="mt-8 border-b-2 border-ink/70 pb-3 text-lg text-muted/70 sm:mt-10 sm:text-xl">
                    Type your answer here...
                  </div>
                  <div className="mt-6 flex items-center gap-3">
                    <span className="rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white">
                      OK
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      press <strong>Enter</strong> <CornerDownLeft className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/10">
                  <div className="h-full w-1/3 rounded-full bg-ink" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-ink text-white">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 sm:py-28">
            <div className="mb-14 max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-200">
                Built for momentum
              </p>
              <h2 className="mt-4 text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">
                Everything you need. Nothing in the way.
              </h2>
            </div>
            <div className="grid gap-px overflow-hidden rounded-card border border-white/15 bg-white/15 sm:grid-cols-3">
              {HIGHLIGHTS.map((highlight) => (
                <div
                  key={highlight.title}
                  className="bg-ink p-7 transition-colors hover:bg-white/[0.04] sm:p-9"
                >
                  <span className="text-sm font-semibold text-brand-200">{highlight.number}</span>
                  <h3 className="mt-14 text-xl font-semibold">{highlight.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-white/60">{highlight.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-8 sm:pt-24">
          <TemplateShowcase />
        </div>
      </main>
    </div>
  );
}

function TemplateShowcase() {
  const { data: templates } = useTemplates();
  if (!templates || templates.length === 0) return null;

  return (
    <section className="pb-28">
      <div className="mb-7 flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Templates</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
            Start with a head start
          </h2>
        </div>
        <Link to="/templates" className="hidden text-sm font-semibold text-ink hover:underline sm:block">
          Browse all →
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {templates.slice(0, 4).map((template) => (
          <Link
            key={template.id}
            to="/templates"
            className="group min-h-48 rounded-card border border-line bg-surface p-6 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-ink/20 hover:shadow-xl"
          >
            <span className="text-xs font-medium text-brand">{template.category}</span>
            <h3 className="mt-10 text-lg font-semibold tracking-[-0.025em] text-ink">
              {template.title}
            </h3>
            <p className="mt-2 text-xs text-muted">{template.fieldCount} questions</p>
            <ArrowRight className="mt-5 h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
          </Link>
        ))}
      </div>
    </section>
  );
}
