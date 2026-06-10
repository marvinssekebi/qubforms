import * as React from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthProvider";
import { SettingsShell, SettingsSection } from "@/features/settings/SettingsShell";
import { useChangePassword, useUpdateMe } from "@/features/settings/hooks";
import { settingsApi } from "@/features/settings/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { setAccessToken } from "@/lib/api";
import { uploadFile } from "@/lib/upload";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/settings/account")({
  component: AccountSettings,
});

function AccountSettings() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const updateMe = useUpdateMe();
  const changePassword = useChangePassword();

  const [name, setName] = React.useState(session?.user.name ?? "");
  const [avatarUrl, setAvatarUrl] = React.useState(session?.user.avatarUrl ?? "");
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  if (!session) return null;

  async function handleAvatar(file: File) {
    setUploadingAvatar(true);
    try {
      const result = await uploadFile(file, { kind: "avatar", authed: true });
      setAvatarUrl(result.url);
      updateMe.mutate({ name: name.trim(), avatarUrl: result.url });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploadingAvatar(false);
    }
  }

  return (
    <SettingsShell session={session} active="account">
      <SettingsSection title="Profile">
        <div className="space-y-3">
          <Labeled label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} className="max-w-sm" />
          </Labeled>
          <Labeled label="Avatar">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-12 w-12 rounded-full border border-line object-cover" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-lg font-semibold text-brand-700">
                  {name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <label className="cursor-pointer">
                <span className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:bg-canvas">
                  {uploadingAvatar ? "Uploading…" : "Upload image"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAvatar(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <Input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="…or paste an image URL"
              className="mt-2 max-w-sm"
            />
          </Labeled>
          <Labeled label="Email">
            <Input value={session.user.email} disabled className="max-w-sm" />
          </Labeled>
          <Button
            size="sm"
            onClick={() =>
              updateMe.mutate({ name: name.trim(), avatarUrl: avatarUrl.trim() || null })
            }
            disabled={updateMe.isPending || !name.trim()}
          >
            Save profile
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection title="Password" description="Changing your password signs you out of other sessions.">
        <div className="space-y-3">
          <Labeled label="Current password">
            <Input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="max-w-sm"
            />
          </Labeled>
          <Labeled label="New password">
            <Input
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className="max-w-sm"
            />
          </Labeled>
          <Button
            size="sm"
            onClick={() =>
              changePassword.mutate(
                { currentPassword: current, newPassword: next },
                { onSuccess: () => { setCurrent(""); setNext(""); } },
              )
            }
            disabled={changePassword.isPending || !current || !next}
          >
            Change password
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection title="Danger zone" description="Permanently delete your account and all workspaces you own.">
        <Button variant="outline" size="sm" className="text-red-600" onClick={() => setConfirmDelete(true)}>
          Delete account
        </Button>
      </SettingsSection>

      <ConfirmDialog
        open={confirmDelete}
        destructive
        title="Delete your account?"
        description="This permanently deletes your account, the workspaces you own, and all their forms and responses. This cannot be undone."
        confirmLabel="Delete account"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await settingsApi.deleteMe();
          setAccessToken(null);
          navigate({ to: "/" });
          window.location.reload();
        }}
      />
    </SettingsShell>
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
