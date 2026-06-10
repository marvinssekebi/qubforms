import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import type { CreatedApiKeyDto } from "@qub/shared";
import { toast } from "sonner";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from "@/features/settings/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/settings/api")({
  component: ApiSettings,
});

function ApiSettings() {
  const { session } = useAuth();
  const [wsId, setWsId] = React.useState(session?.workspaces[0]?.id ?? "");
  const { data: keys, isLoading } = useApiKeys(wsId);
  const create = useCreateApiKey(wsId);
  const revoke = useRevokeApiKey(wsId);

  const [name, setName] = React.useState("");
  const [created, setCreated] = React.useState<CreatedApiKeyDto | null>(null);

  if (!session) return null;

  function addKey() {
    if (!name.trim()) return;
    create.mutate(name.trim(), {
      onSuccess: (key) => {
        setCreated(key);
        setName("");
      },
    });
  }

  return (
    <SettingsShell session={session} active="api">
      {session.workspaces.length > 1 ? (
        <select
          aria-label="Workspace"
          value={wsId}
          onChange={(e) => setWsId(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-medium"
        >
          {session.workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      ) : null}

      <SettingsSection title="API keys" description="Authenticate the REST API with a Bearer key. Keys are shown once.">
        {created ? (
          <div className="mb-4 rounded-lg border border-green-300 bg-green-50 p-3">
            <p className="mb-1 text-xs font-medium text-green-800">
              Copy your new key now — you won't see it again.
            </p>
            <CopyRow value={created.key} />
          </div>
        ) : null}

        {isLoading ? (
          <Spinner className="h-6 w-6" />
        ) : keys && keys.length > 0 ? (
          <div className="mb-4 divide-y divide-line">
            {keys.map((k) => (
              <div key={k.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{k.name}</p>
                  <p className="text-xs text-muted">
                    <code>qbf_{k.hint}…</code> · created {new Date(k.createdAt).toLocaleDateString()}
                    {k.lastUsedAt ? ` · last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : " · never used"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => revoke.mutate(k.id)}
                  aria-label={`Revoke ${k.name}`}
                  className="rounded p-1 text-muted hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-sm text-muted">No API keys yet.</p>
        )}

        <div className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addKey()}
            placeholder="Key name (e.g. Zapier)"
            className="h-9 max-w-xs"
          />
          <Button size="sm" onClick={addKey} disabled={create.isPending || !name.trim()}>
            <Plus className="h-4 w-4" /> Create key
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection title="Using the API">
        <div className="space-y-3 text-sm text-muted">
          <p>List forms and stream responses with your key:</p>
          <pre className="overflow-x-auto rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink">
{`curl -H "Authorization: Bearer qbf_…" \\
  ${window.location.origin}/api/v1/forms

curl -H "Authorization: Bearer qbf_…" \\
  ${window.location.origin}/api/v1/forms/{formId}/responses`}
          </pre>
          <p>
            Webhooks sign each payload with HMAC-SHA256 in the{" "}
            <code className="text-ink">Qub-Signature</code> header — verify it with the webhook's
            signing secret from the Connect tab.
          </p>
        </div>
      </SettingsSection>
    </SettingsShell>
  );
}

function CopyRow({ value }: { value: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="flex items-stretch gap-2">
      <code className="flex-1 overflow-x-auto rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
        {value}
      </code>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
            toast.success("Copied");
            setTimeout(() => setCopied(false), 1500);
          })
        }
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}
