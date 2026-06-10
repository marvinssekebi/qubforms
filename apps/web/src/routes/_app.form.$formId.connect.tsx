import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Plus, RotateCw, Send, Trash2, X } from "lucide-react";
import type { FormDetailDto, RespondentNotification, WebhookDto } from "@qub/shared";
import { useForm, useUpdateForm } from "@/features/forms/hooks";
import {
  useCreateWebhook,
  useDeleteWebhook,
  useDeliveries,
  useRetryDelivery,
  useTestWebhook,
  useUpdateWebhook,
  useWebhooks,
} from "@/features/connect/hooks";
import { FormHeader } from "@/features/forms/FormHeader";
import { FullPageSpinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toggle, SettingRow } from "@/components/ui/toggle";

export const Route = createFileRoute("/_app/form/$formId/connect")({
  component: ConnectPage,
});

function ConnectPage() {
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

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <FormHeader formId={formId} title={form.title} status={form.status} active="connect" />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <WebhooksSection formId={formId} />
          <SelfNotifySection form={form} />
          <RespondentNotifySection form={form} />
        </div>
      </main>
    </div>
  );
}

/* ------------------------------- Webhooks ------------------------------- */

function WebhooksSection({ formId }: { formId: string }) {
  const { data: webhooks, isLoading } = useWebhooks(formId);
  const create = useCreateWebhook(formId);
  const [url, setUrl] = React.useState("");

  function add() {
    const trimmed = url.trim();
    if (!trimmed) return;
    create.mutate({ url: trimmed, enabled: true }, { onSuccess: () => setUrl("") });
  }

  return (
    <Section title="Webhooks" subtitle="POST a signed JSON payload to your endpoint on each completed response.">
      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : webhooks && webhooks.length > 0 ? (
        <div className="space-y-3">
          {webhooks.map((w) => (
            <WebhookRow key={w.id} formId={formId} webhook={w} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">No webhooks yet.</p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="https://example.com/webhook"
          className="h-9 flex-1"
        />
        <Button size="sm" onClick={add} disabled={create.isPending || !url.trim()}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
    </Section>
  );
}

function WebhookRow({ formId, webhook }: { formId: string; webhook: WebhookDto }) {
  const update = useUpdateWebhook(formId);
  const remove = useDeleteWebhook(formId);
  const test = useTestWebhook(formId);
  const [open, setOpen] = React.useState(false);

  return (
    <div className="rounded-lg border border-line">
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="text-muted hover:text-ink"
          aria-label="Toggle deliveries"
        >
          <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-180" : "")} />
        </button>
        <span className="flex-1 truncate font-mono text-sm text-ink" title={webhook.url}>
          {webhook.url}
        </span>
        <Toggle
          checked={webhook.enabled}
          onChange={(v) => update.mutate({ webhookId: webhook.id, patch: { enabled: v } })}
        />
        <Button variant="ghost" size="sm" onClick={() => test.mutate(webhook.id)} disabled={test.isPending}>
          <Send className="h-3.5 w-3.5" /> Test
        </Button>
        <button
          type="button"
          onClick={() => remove.mutate(webhook.id)}
          aria-label="Delete webhook"
          className="rounded p-1.5 text-muted hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {open ? <DeliveryLog formId={formId} webhookId={webhook.id} secret={webhook.secret} /> : null}
    </div>
  );
}

function DeliveryLog({
  formId,
  webhookId,
  secret,
}: {
  formId: string;
  webhookId: string;
  secret: string;
}) {
  const { data: deliveries, isLoading } = useDeliveries(formId, webhookId, true);
  const retry = useRetryDelivery(formId, webhookId);

  return (
    <div className="border-t border-line bg-canvas p-3">
      <p className="mb-2 text-xs text-muted">
        Signing secret: <code className="text-ink">{secret}</code> — verify the{" "}
        <code>Qub-Signature</code> HMAC-SHA256 header.
      </p>
      {isLoading ? (
        <p className="text-xs text-muted">Loading deliveries…</p>
      ) : deliveries && deliveries.length > 0 ? (
        <table className="w-full text-xs">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 pr-2 font-medium">Status</th>
              <th className="py-1 pr-2 font-medium">Code</th>
              <th className="py-1 pr-2 font-medium">Attempts</th>
              <th className="py-1 pr-2 font-medium">Last attempt</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d) => (
              <tr key={d.id} className="border-t border-line">
                <td className="py-1.5 pr-2">
                  <DeliveryStatus status={d.status} />
                </td>
                <td className="py-1.5 pr-2 text-ink">{d.responseCode ?? "—"}</td>
                <td className="py-1.5 pr-2 text-ink">{d.attempts}</td>
                <td className="py-1.5 pr-2 text-muted">
                  {d.lastAttemptAt ? new Date(d.lastAttemptAt).toLocaleString() : "—"}
                </td>
                <td className="py-1.5 text-right">
                  {d.status !== "success" ? (
                    <button
                      type="button"
                      onClick={() => retry.mutate(d.id)}
                      className="inline-flex items-center gap-1 text-brand hover:underline"
                    >
                      <RotateCw className="h-3 w-3" /> Retry
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-xs text-muted">No deliveries yet. Use “Test” to send one.</p>
      )}
    </div>
  );
}

function DeliveryStatus({ status }: { status: "pending" | "success" | "failed" }) {
  const map = {
    success: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
    pending: "bg-amber-100 text-amber-700",
  } as const;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${map[status]}`}>
      {status}
    </span>
  );
}

/* --------------------------- Self notifications --------------------------- */

function SelfNotifySection({ form }: { form: FormDetailDto }) {
  const update = useUpdateForm(form.id, form.workspaceId);
  const emails = form.settings.notifySelfEmails;
  const [email, setEmail] = React.useState("");

  function add() {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || emails.includes(trimmed)) return;
    update.mutate({ settings: { notifySelfEmails: [...emails, trimmed] } });
    setEmail("");
  }
  function removeEmail(target: string) {
    update.mutate({ settings: { notifySelfEmails: emails.filter((e) => e !== target) } });
  }

  return (
    <Section title="Email me on new responses" subtitle="Get an answer summary at each address on every submission.">
      {emails.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {emails.map((e) => (
            <span key={e} className="flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-sm">
              {e}
              <button type="button" onClick={() => removeEmail(e)} aria-label={`Remove ${e}`} className="text-muted hover:text-red-600">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="you@example.com"
          className="h-9 max-w-xs"
        />
        <Button size="sm" onClick={add} disabled={!email.trim()}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
    </Section>
  );
}

/* ------------------------ Respondent notification ------------------------ */

function RespondentNotifySection({ form }: { form: FormDetailDto }) {
  const update = useUpdateForm(form.id, form.workspaceId);
  const rn = form.settings.respondentNotification;
  const emailFields = form.fields.filter((f) => f.type === "email");

  const save = (patch: Partial<RespondentNotification>) =>
    update.mutate({ settings: { respondentNotification: { ...rn, ...patch } } });

  return (
    <Section
      title="Email the respondent"
      subtitle="Send a confirmation to an email answer. Use @ref or {{ref}} to recall answers."
    >
      <SettingRow label="Enabled">
        <Toggle checked={rn.enabled} onChange={(v) => save({ enabled: v })} />
      </SettingRow>

      {rn.enabled ? (
        <div className="mt-4 space-y-3">
          <Labeled label="Send to (email question)">
            <select
              value={rn.toFieldId ?? ""}
              onChange={(e) => save({ toFieldId: e.target.value || null })}
              className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm"
            >
              <option value="">— choose an email question —</option>
              {emailFields.map((f) => (
                <option key={f.ref} value={f.ref}>
                  {f.title || "Email"}
                </option>
              ))}
            </select>
            {emailFields.length === 0 ? (
              <span className="text-xs text-amber-700">Add an Email question to use this.</span>
            ) : null}
          </Labeled>
          <Labeled label="Subject">
            <Input
              defaultValue={rn.subject}
              onBlur={(e) => save({ subject: e.target.value })}
              placeholder="Thanks, @name!"
              className="h-9"
            />
          </Labeled>
          <Labeled label="Body">
            <textarea
              defaultValue={rn.body}
              rows={4}
              onBlur={(e) => save({ body: e.target.value })}
              placeholder="Hi @name, we received your response…"
              className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            />
          </Labeled>
        </div>
      ) : null}
    </Section>
  );
}

/* ------------------------------- Shared UI ------------------------------- */

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {subtitle ? <p className="mb-4 mt-0.5 text-sm text-muted">{subtitle}</p> : <div className="mb-4" />}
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
