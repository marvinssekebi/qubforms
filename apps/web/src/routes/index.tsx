import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Check,
  CornerDownLeft,
  Database,
  FileCheck2,
  Globe2,
  KeyRound,
  LineChart,
  Lock,
  PlugZap,
  ServerCog,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Webhook,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BRAND_TAGLINE } from "@qub/shared";
import { buttonVariants } from "@/components/ui/button";
import { MarketingHeader } from "@/components/app/MarketingHeader";
import { useTemplates } from "@/features/templates/hooks";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

type Feature = {
  icon: LucideIcon;
  title: string;
  body: string;
};

const HIGHLIGHTS = [
  {
    number: "01",
    title: "Conversational forms",
    body: "Turn complex intake, onboarding, and research flows into focused question-by-question journeys.",
  },
  {
    number: "02",
    title: "Enterprise logic",
    body: "Use branching, scoring, answer recall, hidden fields, and variables to route every response precisely.",
  },
  {
    number: "03",
    title: "Live operations",
    body: "Monitor completion funnels, response quality, webhook deliveries, and team activity as work happens.",
  },
];

const ENTERPRISE_FEATURES: Feature[] = [
  {
    icon: Workflow,
    title: "Visual workflow builder",
    body: "Design multi-step flows with branching, reusable variables, conditional screens, and review gates.",
  },
  {
    icon: BarChart3,
    title: "Executive analytics",
    body: "Track starts, drop-off, completion rate, source quality, and trend lines without exporting first.",
  },
  {
    icon: PlugZap,
    title: "Operational integrations",
    body: "Trigger signed webhooks, pipe answers into internal tools, and keep delivery status visible.",
  },
  {
    icon: Users,
    title: "Team workspaces",
    body: "Invite teammates, manage roles, separate work by workspace, and keep forms organized at scale.",
  },
  {
    icon: ShieldCheck,
    title: "Governed publishing",
    body: "Publish polished public forms with brand controls, preview links, QR sharing, and safer rollouts.",
  },
  {
    icon: FileCheck2,
    title: "Clean response records",
    body: "Review individual responses, summarize trends, and export dependable CSVs for audit or analysis.",
  },
];

const SECURITY_POINTS = [
  { icon: Lock, label: "Role-based workspace access" },
  { icon: KeyRound, label: "API keys and signed webhooks" },
  { icon: ServerCog, label: "Delivery logs and retry visibility" },
  { icon: Database, label: "Structured exports for records teams" },
];

const WORKFLOW_STEPS = [
  {
    label: "Design",
    title: "Build the journey",
    body: "Start from templates or compose every screen, choice, rule, and variable yourself.",
  },
  {
    label: "Launch",
    title: "Publish everywhere",
    body: "Share a link, embed the experience, generate a QR code, and keep branding consistent.",
  },
  {
    label: "Operate",
    title: "Act on answers",
    body: "Route submissions through webhooks, inspect response quality, and monitor conversion.",
  },
];

const INTEGRATIONS = ["CRM", "Support", "Data warehouse", "Slack", "ATS", "Webhook"];

function LandingPage() {
  return (
    <div className="min-h-full overflow-hidden">
      <MarketingHeader />

      <main>
        <HeroSection />
        <LogoTrustBand />
        <HighlightsSection />
        <EnterpriseFeaturesSection />
        <WorkflowSection />
        <SecuritySection />
        <TemplateShowcase />
        <FinalCtaSection />
      </main>
    </div>
  );
}

function HeroSection() {
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:pb-24 lg:pt-20">
      <div className="relative z-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/75 px-3.5 py-2 text-xs font-semibold text-muted shadow-sm backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-brand" />
          {BRAND_TAGLINE}
        </span>
        <h1 className="mt-7 max-w-3xl font-display text-[clamp(3rem,14vw,6.8rem)] font-bold leading-[0.92] text-ink">
          Forms for teams that need the whole story.
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-muted sm:text-xl">
          Qub-Forms turns high-stakes intake, research, feedback, and operations workflows into elegant conversations with logic, analytics, and integrations built in.
        </p>
        <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Link to="/signup" className={`w-full sm:w-auto ${buttonVariants({ variant: "brand", size: "lg" })}`}>
            Start building free <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/templates" className={`w-full sm:w-auto ${buttonVariants({ variant: "outline", size: "lg" })}`}>
            Explore templates
          </Link>
        </div>
        <div className="mt-6 grid max-w-xl gap-3 text-sm text-muted sm:grid-cols-3">
          {["No credit card", "Live analytics", "Signed webhooks"].map((item) => (
            <span key={item} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" /> {item}
            </span>
          ))}
        </div>
      </div>

      <EnterpriseMockup />
    </section>
  );
}

function EnterpriseMockup() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:mr-0">
      <div className="absolute -inset-10 -z-10 rounded-[44px] bg-brand-100/80 blur-3xl" />
      <div className="rotate-[1deg] rounded-[30px] border border-black/10 bg-[#d9f26a] p-2.5 shadow-[0_28px_70px_rgba(31,31,29,.16)] sm:rounded-[34px] sm:p-3">
        <div className="overflow-hidden rounded-[24px] bg-[#f8f7f2]">
          <div className="flex items-center justify-between border-b border-black/10 px-5 py-4">
            <div>
              <span className="text-xs font-semibold uppercase text-muted">Enterprise intake</span>
              <p className="text-sm font-bold tracking-tight text-ink">Q4 customer onboarding</p>
            </div>
            <span className="rounded-full bg-black/[0.07] px-3 py-1 text-xs font-semibold text-ink">Live</span>
          </div>

          <div className="grid min-h-[470px] gap-px bg-black/10 sm:min-h-[540px] sm:grid-cols-[1fr_.78fr]">
            <div className="flex flex-col bg-[#f8f7f2] p-5 sm:p-7">
              <div className="mb-8 flex items-center justify-between text-xs font-semibold text-muted">
                <span>Screen 04</span>
                <span>Logic enabled</span>
              </div>
              <div className="my-auto">
                <p className="mb-4 text-sm font-semibold text-brand">Branch A - strategic account</p>
                <h2 className="max-w-md text-2xl font-semibold leading-tight sm:text-4xl">
                  Which systems should receive this onboarding record?
                </h2>
                <div className="mt-8 grid gap-3">
                  {["CRM account", "Implementation queue", "Data warehouse"].map((choice, index) => (
                    <div
                      key={choice}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold ${
                        index === 0 ? "border-ink bg-ink text-white" : "border-black/10 bg-white text-ink"
                      }`}
                    >
                      {choice}
                      {index === 0 ? <Check className="h-4 w-4" /> : null}
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex items-center gap-3">
                  <span className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white">OK</span>
                  <span className="flex items-center gap-1 text-xs text-muted">
                    press <strong>Enter</strong> <CornerDownLeft className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-black/10">
                <div className="h-full w-2/3 rounded-full bg-ink" />
              </div>
            </div>

            <div className="grid gap-px bg-black/10">
              <MockPanel title="Completion" value="84%" icon={LineChart} />
              <MockPanel title="Webhook health" value="99.9%" icon={Webhook} />
              <MockPanel title="Open tasks" value="17" icon={UserCheck} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MockPanel({ title, value, icon: Icon }: { title: string; value: string; icon: LucideIcon }) {
  return (
    <div className="bg-white p-5">
      <div className="mb-5 flex items-center justify-between">
        <span className="text-xs font-semibold text-muted">{title}</span>
        <Icon className="h-4 w-4 text-brand" />
      </div>
      <p className="font-display text-4xl font-bold text-ink">{value}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-canvas">
        <div className="h-full w-4/5 rounded-full bg-success" />
      </div>
    </div>
  );
}

function LogoTrustBand() {
  return (
    <section className="border-y border-line bg-surface/70">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted">
          Built for cross-functional teams
        </p>
        <div className="grid grid-cols-2 gap-3 text-sm font-semibold text-ink sm:grid-cols-4">
          {["Ops", "People", "Product", "Research"].map((team) => (
            <span key={team} className="rounded-lg border border-line bg-canvas px-4 py-3 text-center">
              {team}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function HighlightsSection() {
  return (
    <section className="bg-ink text-white">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 sm:py-28">
        <div className="mb-14 grid gap-8 lg:grid-cols-[.8fr_1fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-200">
              Built for momentum
            </p>
            <h2 className="mt-4 font-display text-4xl font-bold sm:text-5xl">
              Powerful enough for process. Calm enough for people.
            </h2>
          </div>
          <p className="max-w-2xl text-base leading-7 text-white/60 lg:justify-self-end">
            Enterprise form work is not just asking questions. It is routing answers, maintaining context, respecting teams, and proving what happened.
          </p>
        </div>
        <div className="grid gap-px overflow-hidden rounded-card border border-white/15 bg-white/15 sm:grid-cols-3">
          {HIGHLIGHTS.map((highlight) => (
            <div key={highlight.title} className="bg-ink p-7 transition-colors hover:bg-white/[0.04] sm:p-9">
              <span className="text-sm font-semibold text-brand-200">{highlight.number}</span>
              <h3 className="mt-14 text-xl font-semibold">{highlight.title}</h3>
              <p className="mt-3 text-sm leading-6 text-white/60">{highlight.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function EnterpriseFeaturesSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8 sm:py-28">
      <div className="mb-12 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Platform depth</p>
        <h2 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">
          The features enterprise teams expect, without the heavy software feeling.
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ENTERPRISE_FEATURES.map((feature) => (
          <FeatureCard key={feature.title} feature={feature} />
        ))}
      </div>
    </section>
  );
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon;

  return (
    <article className="rounded-card border border-line bg-surface p-6 shadow-card transition-all hover:-translate-y-1 hover:border-ink/20 hover:shadow-pop">
      <div className="mb-10 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-lg font-semibold text-ink">{feature.title}</h3>
      <p className="mt-3 text-sm leading-6 text-muted">{feature.body}</p>
    </article>
  );
}

function WorkflowSection() {
  return (
    <section className="border-y border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Operating model</p>
          <h2 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">
            From first draft to live business system.
          </h2>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted">
            Build once, launch confidently, and keep improving with the data your teams already need.
          </p>
        </div>
        <div className="grid gap-4">
          {WORKFLOW_STEPS.map((step, index) => (
            <div key={step.title} className="grid gap-4 rounded-card border border-line bg-canvas p-5 sm:grid-cols-[8rem_1fr] sm:p-6">
              <span className="flex h-10 w-fit items-center rounded-full bg-ink px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white">
                {index + 1}. {step.label}
              </span>
              <div>
                <h3 className="text-xl font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SecuritySection() {
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_.95fr] lg:items-center">
      <div className="rounded-[28px] border border-line bg-ink p-5 text-white shadow-pop sm:p-7">
        <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-5">
          <div className="mb-8 flex items-center justify-between">
            <span className="text-sm font-semibold text-white/70">Governance console</span>
            <ShieldCheck className="h-5 w-5 text-[#d9f26a]" />
          </div>
          <div className="grid gap-3">
            {SECURITY_POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.label} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3">
                  <Icon className="h-4 w-4 text-brand-200" />
                  <span className="text-sm font-semibold">{point.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-8 rounded-xl bg-[#d9f26a] p-4 text-ink">
            <p className="text-xs font-semibold uppercase tracking-[0.16em]">Delivery monitor</p>
            <p className="mt-2 font-display text-3xl font-bold">2,418 events synced</p>
            <p className="mt-2 text-sm text-ink/70">0 failed deliveries in the last 24 hours</p>
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Security and scale</p>
        <h2 className="mt-3 font-display text-4xl font-bold text-ink sm:text-5xl">
          Serious controls for forms that touch real operations.
        </h2>
        <p className="mt-5 text-base leading-7 text-muted">
          Keep access, delivery, publishing, and records visible so teams can trust the flow from question to action.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {INTEGRATIONS.map((name) => (
            <span key={name} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink">
              <Globe2 className="h-4 w-4 text-brand" />
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function TemplateShowcase() {
  const { data: templates } = useTemplates();
  if (!templates || templates.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-8 sm:pb-28">
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand">Templates</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
            Start with a proven workflow
          </h2>
        </div>
        <Link to="/templates" className="hidden text-sm font-semibold text-ink hover:underline sm:block">
          Browse all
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
            <h3 className="mt-10 text-lg font-semibold text-ink">{template.title}</h3>
            <p className="mt-2 text-xs text-muted">{template.fieldCount} questions</p>
            <ArrowRight className="mt-5 h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function FinalCtaSection() {
  return (
    <section className="bg-ink px-4 py-16 text-white sm:px-8 sm:py-20">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-200">Ready for enterprise work</p>
          <h2 className="mt-3 font-display text-4xl font-bold sm:text-5xl">
            Build the form your operations team actually wants to use.
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link to="/signup" className={buttonVariants({ variant: "brand", size: "lg" })}>
            Create your workspace <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/templates" className="inline-flex items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
            View templates
          </Link>
        </div>
      </div>
    </section>
  );
}
