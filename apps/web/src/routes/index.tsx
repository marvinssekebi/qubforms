import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND_TAGLINE } from "@qub/shared";
import { buttonVariants } from "@/components/ui/button";
import { MarketingHeader } from "@/components/app/MarketingHeader";
import { useTemplates } from "@/features/templates/hooks";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const HIGHLIGHTS = [
  {
    title: "One question at a time",
    body: "Conversational forms with smooth slide transitions that feel like a chat, not a survey.",
  },
  {
    title: "Logic that branches",
    body: "Jump, score, and personalize with a visual rule builder — no spreadsheets required.",
  },
  {
    title: "Answers in real time",
    body: "Watch responses land live, see drop-off funnels, and export clean CSVs.",
  },
];

function LandingPage() {
  return (
    <div className="min-h-full">
      <MarketingHeader />

      <main className="mx-auto max-w-6xl px-6">
        <section className="py-20 text-center">
          <span className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
            {BRAND_TAGLINE}
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-5xl font-extrabold tracking-tight text-ink sm:text-6xl">
            Forms people actually{" "}
            <span className="text-brand">enjoy</span> filling out.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Build beautiful, conversational forms in minutes. Share a link,
            collect responses, and turn answers into insight.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Link to="/signup" className={buttonVariants({ variant: "brand", size: "lg" })}>
              Create your first form
            </Link>
            <Link to="/login" className={buttonVariants({ variant: "outline", size: "lg" })}>
              I already have an account
            </Link>
          </div>
        </section>

        <section className="grid gap-6 pb-16 sm:grid-cols-3">
          {HIGHLIGHTS.map((h) => (
            <div
              key={h.title}
              className="rounded-card border border-line bg-surface p-6 text-left shadow-sm"
            >
              <h3 className="text-lg font-semibold text-ink">{h.title}</h3>
              <p className="mt-2 text-sm text-muted">{h.body}</p>
            </div>
          ))}
        </section>

        <TemplateShowcase />
      </main>
    </div>
  );
}

function TemplateShowcase() {
  const { data: templates } = useTemplates();
  if (!templates || templates.length === 0) return null;
  return (
    <section className="pb-24">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-ink">Start from a template</h2>
        <Link to="/templates" className="text-sm font-medium text-brand hover:underline">
          Browse all →
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {templates.slice(0, 4).map((t) => (
          <Link
            key={t.id}
            to="/templates"
            className="rounded-card border border-line bg-surface p-5 text-left shadow-sm transition-shadow hover:shadow-md"
          >
            <span className="text-xs font-medium text-brand">{t.category}</span>
            <h3 className="mt-1 font-semibold text-ink">{t.title}</h3>
            <p className="mt-1 text-xs text-muted">{t.fieldCount} questions</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
