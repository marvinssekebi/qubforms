import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  qk,
  type AuthSession,
  type DigestCadence,
  type InviteMemberInput,
  type MemberRole,
} from "@qub/shared";
import { toast } from "sonner";
import { settingsApi } from "./api";

/* ------------------------------- Account ------------------------------- */

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.updateMe,
    onSuccess: (user) => {
      qc.setQueryData<AuthSession | null>(qk.me(), (prev) =>
        prev ? { ...prev, user } : prev,
      );
      toast.success("Profile updated.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: settingsApi.changePassword,
    onSuccess: () => toast.success("Password changed."),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* ------------------------------ Workspace ------------------------------ */

export function useWorkspaceDetail(wsId: string) {
  return useQuery({
    queryKey: qk.workspaceDetail(wsId),
    queryFn: () => settingsApi.workspaceDetail(wsId),
    enabled: !!wsId,
  });
}

export function useRenameWorkspace(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => settingsApi.renameWorkspace(wsId, name),
    onSuccess: (detail) => {
      qc.setQueryData(qk.workspaceDetail(wsId), detail);
      qc.invalidateQueries({ queryKey: qk.me() }); // workspace name in switcher
      toast.success("Workspace renamed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateWorkspaceDigest(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (digestCadence: DigestCadence) =>
      settingsApi.updateWorkspaceDigest(wsId, digestCadence),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workspaceDetail(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useInviteMember(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: InviteMemberInput) => settingsApi.invite(wsId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.workspaceDetail(wsId) });
      toast.success("Invite sent.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRevokeInvite(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => settingsApi.revokeInvite(wsId, inviteId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workspaceDetail(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemoveMember(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => settingsApi.removeMember(wsId, memberId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workspaceDetail(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateMemberRole(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: MemberRole }) =>
      settingsApi.updateMemberRole(wsId, memberId, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workspaceDetail(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

/* ------------------------------- API keys ------------------------------- */

export function useApiKeys(wsId: string) {
  return useQuery({
    queryKey: qk.apiKeys(wsId),
    queryFn: () => settingsApi.apiKeys(wsId),
    enabled: !!wsId,
  });
}

export function useCreateApiKey(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => settingsApi.createApiKey(wsId, { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.apiKeys(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRevokeApiKey(wsId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (keyId: string) => settingsApi.revokeApiKey(wsId, keyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.apiKeys(wsId) }),
    onError: (e: Error) => toast.error(e.message),
  });
}
