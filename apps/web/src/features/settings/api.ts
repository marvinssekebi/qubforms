import type {
  ApiKeyDto,
  CreatedApiKeyDto,
  CreateApiKeyInput,
  DigestCadence,
  InviteMemberInput,
  InvitePreviewDto,
  MemberRole,
  PublicUser,
  UpdateMeInput,
  WorkspaceDetailDto,
  WorkspaceInviteDto,
} from "@qub/shared";
import { api } from "@/lib/api";

export const settingsApi = {
  // Account
  updateMe: (patch: UpdateMeInput) => api.patch<PublicUser>("/me", patch),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    api.post<{ ok: true }>("/me/change-password", input),
  deleteMe: () => api.delete<void>("/me"),

  // Workspace
  workspaceDetail: (wsId: string) => api.get<WorkspaceDetailDto>(`/workspaces/${wsId}`),
  renameWorkspace: (wsId: string, name: string) =>
    api.patch<WorkspaceDetailDto>(`/workspaces/${wsId}`, { name }),
  updateWorkspaceDigest: (wsId: string, digestCadence: DigestCadence) =>
    api.patch<WorkspaceDetailDto>(`/workspaces/${wsId}`, { digestCadence }),
  invite: (wsId: string, input: InviteMemberInput) =>
    api.post<WorkspaceInviteDto>(`/workspaces/${wsId}/invites`, input),
  revokeInvite: (wsId: string, inviteId: string) =>
    api.delete<void>(`/workspaces/${wsId}/invites/${inviteId}`),
  removeMember: (wsId: string, memberId: string) =>
    api.delete<void>(`/workspaces/${wsId}/members/${memberId}`),
  updateMemberRole: (wsId: string, memberId: string, role: MemberRole) =>
    api.patch<void>(`/workspaces/${wsId}/members/${memberId}`, { role }),
  leaveWorkspace: (wsId: string) => api.post<void>(`/workspaces/${wsId}/leave`),

  // API keys
  apiKeys: (wsId: string) =>
    api.get<{ apiKeys: ApiKeyDto[] }>(`/workspaces/${wsId}/api-keys`).then((r) => r.apiKeys),
  createApiKey: (wsId: string, input: CreateApiKeyInput) =>
    api.post<CreatedApiKeyDto>(`/workspaces/${wsId}/api-keys`, input),
  revokeApiKey: (wsId: string, keyId: string) =>
    api.delete<void>(`/workspaces/${wsId}/api-keys/${keyId}`),

  // Invites
  previewInvite: (token: string) => api.get<InvitePreviewDto>(`/invites/${token}`),
  acceptInvite: (token: string) =>
    api.post<{ workspaceSlug: string }>(`/invites/${token}/accept`),
};
