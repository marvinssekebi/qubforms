import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import QRCode from "qrcode";
import { Check, Copy, Download, Plus, Trash2 } from "lucide-react";
import type { FormDetailDto } from "@qub/shared";
import { toast } from "sonner";
import {
  useCreateHiddenField,
  useDeleteHiddenField,
  useForm,
  useUpdateForm,
} from "@/features/forms/hooks";
import { FormHeader } from "@/features/forms/FormHeader";
import { FullPageSpinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/form/$formId/share")({
  component: SharePage,
});

type EmbedKind = "standard" | "full-page" | "popup" | "slider";

function SharePage() {
  const { formId } = Route.useParams();
  const { data: form, isLoading } = useForm(formId);

  if (isLoading) return <FullPageSpinner />;
  if (!form) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted">This form could not be loaded.</p>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/to/${form.slug}`;
  const isPublished = form.status === "published";

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <FormHeader formId={formId} title={form.title} status={form.status} active="share" />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {!isPublished ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              This form isn't published yet. Publish it from the builder to make the link live.
            </div>
          ) : null}

          <LinkSection url={publicUrl} />
          <EmbedSection url={publicUrl} />
          <HiddenFieldsSection form={form} baseUrl={publicUrl} />
          <MetaSection form={form} />
        </div>
      </main>
    </div>
  );
}

/* -------------------------------- Link --------------------------------- */

function LinkSection({ url }: { url: string }) {
  const [qr, setQr] = React.useState<string | null>(null);
  React.useEffect(() => {
    QRCode.toDataURL(url, { width: 240, margin: 1 })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  return (
    <Section title="Share a link">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex-1 space-y-3">
          <CopyRow value={url} />
          <a href={url} target="_blank" rel="noreferrer" className="text-sm text-brand hover:underline">
            Open form in a new tab →
          </a>
        </div>
        {qr ? (
          <div className="flex flex-col items-center gap-2">
            <img src={qr} alt="QR code" className="h-32 w-32 rounded-lg border border-line" />
            <a
              href={qr}
              download="qubforms-qr.png"
              className="flex items-center gap-1 text-xs text-brand hover:underline"
            >
              <Download className="h-3 w-3" /> PNG
            </a>
          </div>
        ) : null}
      </div>
    </Section>
  );
}

/* -------------------------------- Embed -------------------------------- */

function embedSnippet(kind: EmbedKind, url: string): string {
  switch (kind) {
    case "standard":
      return `<iframe src="${url}" width="100%" height="600" frameborder="0" style="border:0" allow="fullscreen"></iframe>`;
    case "full-page":
      return `<iframe src="${url}?embed=full-page" style="position:fixed;inset:0;width:100%;height:100%;border:0" allow="fullscreen"></iframe>`;
    case "popup":
      return `<button onclick="window.open('${url}?embed=popup','qubform','width=720,height=800')">Open form</button>`;
    case "slider":
      return `<a href="${url}?embed=slider" target="qubform-slider" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#6246ea;color:#fff;text-decoration:none">Open form</a>`;
  }
}

function EmbedSection({ url }: { url: string }) {
  const [kind, setKind] = React.useState<EmbedKind>("standard");
  const snippet = embedSnippet(kind, url);

  return (
    <Section title="Embed in your site">
      <div className="mb-3 flex flex-wrap gap-2">
        {(["standard", "full-page", "popup", "slider"] as EmbedKind[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={
              "rounded-lg border px-3 py-1.5 text-sm font-medium capitalize " +
              (kind === k ? "border-brand bg-brand-50 text-brand" : "border-line text-muted hover:text-ink")
            }
          >
            {k.replace("-", " ")}
          </button>
        ))}
      </div>
      <CopyRow value={snippet} mono multiline />
      {kind === "standard" ? (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-muted">Live preview</p>
          <div className="overflow-hidden rounded-lg border border-line" style={{ height: 320 }}>
            <iframe src={url} title="Embed preview" className="h-full w-full" style={{ border: 0 }} />
          </div>
        </div>
      ) : null}
    </Section>
  );
}

/* ----------------------------- Hidden fields ----------------------------- */

function HiddenFieldsSection({ form, baseUrl }: { form: FormDetailDto; baseUrl: string }) {
  const create = useCreateHiddenField(form.id);
  const remove = useDeleteHiddenField(form.id);
  const [name, setName] = React.useState("");

  const exampleUrl =
    form.hiddenFields.length > 0
      ? `${baseUrl}?${form.hiddenFields.map((h) => `${h.name}=value`).join("&")}`
      : null;

  function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    create.mutate({ name: trimmed }, { onSuccess: () => setName("") });
  }

  return (
    <Section title="Hidden fields">
      <p className="mb-3 text-sm text-muted">
        Capture data from the link's query string (e.g. <code>?source=newsletter</code>) and store
        it on every response.
      </p>

      {form.hiddenFields.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {form.hiddenFields.map((h) => (
            <span
              key={h.id}
              className="flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-sm"
            >
              <code className="text-ink">{h.name}</code>
              <button
                type="button"
                onClick={() => remove.mutate(h.id)}
                aria-label={`Remove ${h.name}`}
                className="text-muted hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="source"
          className="h-9 max-w-xs"
        />
        <Button size="sm" onClick={add} disabled={create.isPending || !name.trim()}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {exampleUrl ? (
        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-muted">Example URL</p>
          <CopyRow value={exampleUrl} mono />
        </div>
      ) : null}
    </Section>
  );
}

/* ------------------------------ Social meta ------------------------------ */

function MetaSection({ form }: { form: FormDetailDto }) {
  const update = useUpdateForm(form.id, form.workspaceId);
  const s = form.settings;

  return (
    <Section title="Social sharing">
      <p className="mb-3 text-sm text-muted">
        Customize how the form looks when shared on social media.
      </p>
      <div className="space-y-3">
        <Labeled label="Title">
          <Input
            defaultValue={s.metaTitle ?? ""}
            placeholder={form.title}
            onBlur={(e) =>
              update.mutate({ settings: { metaTitle: e.target.value.trim() || null } })
            }
            className="h-9"
          />
        </Labeled>
        <Labeled label="Description">
          <textarea
            defaultValue={s.metaDescription ?? ""}
            rows={2}
            onBlur={(e) =>
              update.mutate({ settings: { metaDescription: e.target.value.trim() || null } })
            }
            className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          />
        </Labeled>
        <Labeled label="Image URL">
          <Input
            defaultValue={s.metaImageUrl ?? ""}
            placeholder="https://…"
            onBlur={(e) =>
              update.mutate({ settings: { metaImageUrl: e.target.value.trim() || null } })
            }
            className="h-9"
          />
        </Labeled>
      </div>
    </Section>
  );
}

/* ------------------------------- Shared UI ------------------------------- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

function CopyRow({
  value,
  mono,
  multiline,
}: {
  value: string;
  mono?: boolean;
  multiline?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);
  function copy() {
    navigator.clipboard.writeText(value).then(
      () => {
        setCopied(true);
        toast.success("Copied to clipboard");
        setTimeout(() => setCopied(false), 1500);
      },
      () => toast.error("Couldn't copy"),
    );
  }
  return (
    <div className="flex items-stretch gap-2">
      <div
        className={
          "flex-1 overflow-x-auto rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink " +
          (mono ? "font-mono " : "") +
          (multiline ? "whitespace-pre-wrap break-all" : "whitespace-nowrap")
        }
      >
        {value}
      </div>
      <Button variant="outline" size="sm" onClick={copy} className="shrink-0">
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}
