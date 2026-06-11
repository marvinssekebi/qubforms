import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2, X } from "lucide-react";
import { ROLE_RANK, type DigestCadence, type MemberRole, type WorkspaceDetailDto } from "@qub/shared";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import {
  useInviteMember,
  useRemoveMember,
  useRenameWorkspace,
  useRevokeInvite,
  useUpdateMemberRole,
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
  const isAdmin = ROLE_RANK[detail.role] >= ROLE_RANK.admin;
  const rename = useRenameWorkspace(detail.id);
  const updateDigest = useUpdateWorkspaceDigest(detail.id);
  const invite = useInviteMember(detail.id);
  const revoke = useRevokeInvite(detail.id);
  const removeMember = useRemoveMember(detail.id);
  const updateRole = useUpdateMemberRole(detail.id);

  const [name, setName] = React.useState(detail.name);
  React.useEffect(() => setName(detail.name), [detail.name]);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<"admin" | "member">("member");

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

      <SettingsSection title="Members" description={`${detail.members.length} member${detail.members.length === 1 ? "" : "s"}`}>
        <div className="divide-y divide-line">
          {detail.members.map((m) => (
            <div key={m.userId} className="flex items-center gap-3 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                {m.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{m.name}</p>
                <p className="truncate text-xs text-muted">{m.email}</p>
              </div>
              {m.isOwner ? (
                <span className="text-xs font-medium text-muted">Owner</span>
              ) : isOwner ? (
                <select
                  value={m.role}
                  onChange={(e) =>
                    updateRole.mutate({ memberId: m.userId, role: e.target.value as MemberRole })
                  }
                  className="h-8 rounded-md border border-line bg-surface px-2 text-xs"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              ) : (
                <span className="text-xs font-medium capitalize text-muted">{m.role}</span>
              )}
              {!m.isOwner && isAdmin ? (
                <button
                  type="button"
                  onClick={() => removeMember.mutate(m.userId)}
                  aria-label={`Remove ${m.name}`}
                  className="rounded p-1 text-muted hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </SettingsSection>

      {isAdmin ? (
        <SettingsSection title="Invite a teammate" description="They'll get an email link to join this workspace.">
          {detail.invites.length > 0 ? (
            <div className="mb-4 space-y-2">
              {detail.invites.map((inv) => (
                <div key={inv.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                  <span className="flex-1 truncate text-ink">{inv.email}</span>
                  <span className="text-xs capitalize text-muted">{inv.role} · pending</span>
                  <button
                    type="button"
                    onClick={() => revoke.mutate(inv.id)}
                    aria-label="Revoke invite"
                    className="text-muted hover:text-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-end gap-2">
            <label className="block flex-1 space-y-1.5">
              <span className="text-sm font-medium text-ink">Email</span>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@example.com"
                className="min-w-[200px]"
              />
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "member")}
              className="h-10 rounded-lg border border-line bg-surface px-2 text-sm"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <Button
              onClick={() => invite.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail("") })}
              disabled={invite.isPending || !email.trim()}
            >
              Send invite
            </Button>
          </div>
        </SettingsSection>
      ) : null}
    </>
  );
}
