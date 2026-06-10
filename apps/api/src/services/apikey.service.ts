import { and, asc, eq } from "drizzle-orm";
import type { ApiKeyDto, CreateApiKeyInput, CreatedApiKeyDto } from "@qub/shared";
import { db } from "../db/client";
import { apiKeys } from "../db/schema/index";
import { notFound } from "../http/errors";
import { generateToken, hashToken } from "../lib/crypto";

type ApiKeyRow = typeof apiKeys.$inferSelect;

const KEY_PREFIX = "qbf_";

// The raw key is never stored, so we identify keys by a stable fingerprint
// derived from the (already one-way) hash — safe to display.
function fingerprint(keyHash: string): string {
  return keyHash.slice(0, 8);
}

function toDto(k: ApiKeyRow): ApiKeyDto {
  return {
    id: k.id,
    name: k.name,
    hint: fingerprint(k.keyHash),
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    createdAt: k.createdAt.toISOString(),
  };
}

export async function listApiKeys(workspaceId: string): Promise<ApiKeyDto[]> {
  const rows = await db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.workspaceId, workspaceId))
    .orderBy(asc(apiKeys.createdAt));
  return rows.map(toDto);
}

export async function createApiKey(
  workspaceId: string,
  input: CreateApiKeyInput,
): Promise<CreatedApiKeyDto> {
  const key = `${KEY_PREFIX}${generateToken(24)}`;
  const [created] = await db
    .insert(apiKeys)
    .values({ workspaceId, name: input.name, keyHash: hashToken(key) })
    .returning();
  return { ...toDto(created!), key };
}

export async function revokeApiKey(workspaceId: string, keyId: string): Promise<void> {
  const res = await db
    .delete(apiKeys)
    .where(and(eq(apiKeys.id, keyId), eq(apiKeys.workspaceId, workspaceId)))
    .returning({ id: apiKeys.id });
  if (res.length === 0) throw notFound("API key not found.");
}

/** Resolve a presented bearer key to its workspace, bumping `lastUsedAt`. */
export async function resolveApiKey(presented: string): Promise<{ workspaceId: string } | null> {
  if (!presented.startsWith(KEY_PREFIX)) return null;
  const row = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, hashToken(presented)),
  });
  if (!row) return null;
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.id));
  return { workspaceId: row.workspaceId };
}
