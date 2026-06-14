import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { DigestCadence, WorkspaceDetailDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import {
  useRenameWorkspace,
  useUpdateWorkspaceDigest,
  useWorkspaceDetail,
} from "@/features/settings/hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export const Route = createFileRoute("/_app/settings/workspace")({
  component: WorkspaceSettings,
});

function WorkspaceSettings() {
  const { session } = useAuth();
  const [wsId, setWsId] = React.useState(session?.workspaces[0]?.id ?? "");
  const { data: detail, isLoading } = useWorkspaceDetail(wsId);

  if (!session) return null;

  return (
    <SettingsShell session={session} active="workspace">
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

      {isLoading || !detail ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <WorkspacePanels detail={detail} />
      )}
    </SettingsShell>
  );
}

function WorkspacePanels({ detail }: { detail: WorkspaceDetailDto }) {
  const isOwner = detail.role === "owner";
  const rename = useRenameWorkspace(detail.id);
  const updateDigest = useUpdateWorkspaceDigest(detail.id);

  const [name, setName] = React.useState(detail.name);
  React.useEffect(() => setName(detail.name), [detail.name]);

  return (
    <>
      <SettingsSection title="General">
        <div className="flex items-end gap-2">
          <label className="block flex-1 space-y-1.5">
            <span className="text-sm font-medium text-ink">Workspace name</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isOwner} className="max-w-sm" />
          </label>
          {isOwner ? (
            <Button size="sm" onClick={() => rename.mutate(name.trim())} disabled={!name.trim() || name === detail.name}>
              Save
            </Button>
          ) : null}
        </div>
      </SettingsSection>

      <SettingsSection title="Email digests" description="A periodic summary of responses, sent to the workspace owner.">
        <label className="flex items-center gap-3">
          <span className="text-sm font-medium text-ink">Send me a digest</span>
          <select
            value={detail.digestCadence}
            disabled={!isOwner}
            onChange={(e) => updateDigest.mutate(e.target.value as DigestCadence)}
            className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
          >
            <option value="off">Off</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
      </SettingsSection>

      <SettingsSection title="Members" description="Manage members and invitations from the workspace sidebar.">
        <Link
          to="/workspaces/$wsSlug/members"
          params={{ wsSlug: detail.slug }}
          className="text-sm font-medium text-brand hover:underline"
        >
          Go to Members →
        </Link>
      </SettingsSection>
    </>
  );
}
