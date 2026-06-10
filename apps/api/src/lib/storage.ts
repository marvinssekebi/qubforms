import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { env } from "../env";

/**
 * Storage abstraction (spec §2). `LocalStorage` is implemented fully; the
 * interface is shaped so an `S3Storage` can be dropped in via `STORAGE_DRIVER`
 * without touching callers. Stored objects are addressed by an opaque `key`;
 * `publicUrl(key)` resolves it to a servable URL.
 */
export interface StoredObject {
  key: string;
  url: string;
}

export interface StorageProvider {
  save(input: { buffer: Buffer; fileName: string; mimeType: string }): Promise<StoredObject>;
  publicUrl(key: string): string;
}

/** Safe, collision-free object key that keeps the original extension. */
function makeKey(fileName: string): string {
  const ext = extname(fileName).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 10);
  // Shard into 2-char prefix dirs to avoid huge flat directories.
  const id = randomUUID();
  return `${id.slice(0, 2)}/${id}${ext}`;
}

class LocalStorage implements StorageProvider {
  private readonly root = resolve(env.STORAGE_LOCAL_DIR);

  async save(input: { buffer: Buffer; fileName: string; mimeType: string }): Promise<StoredObject> {
    const key = makeKey(input.fileName);
    const dest = join(this.root, key);
    await mkdir(join(dest, ".."), { recursive: true });
    await writeFile(dest, input.buffer);
    return { key, url: this.publicUrl(key) };
  }

  publicUrl(key: string): string {
    return `${env.API_PUBLIC_URL}/uploads/${key}`;
  }
}

let provider: StorageProvider | null = null;

export function storage(): StorageProvider {
  if (!provider) {
    // Only `local` is implemented; `s3` would be constructed here.
    provider = new LocalStorage();
  }
  return provider;
}

/** Absolute on-disk root for static serving of local uploads. */
export const localUploadsRoot = resolve(env.STORAGE_LOCAL_DIR);

/** Stable hash of a buffer (dedupe / integrity, if needed by callers). */
export const hashBuffer = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");
