import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { createHash, createHmac, randomBytes } from "node:crypto";

/** Password hashing (Argon2id, spec §2). @node-rs/argon2 defaults to argon2id. */
export const hashPassword = (plain: string) => argonHash(plain);

export const verifyPassword = (hash: string, plain: string) =>
  argonVerify(hash, plain).catch(() => false);

/**
 * Opaque tokens (email verification, password reset, refresh tokens, API keys)
 * are generated as random strings and stored only as SHA-256 hashes, so a DB
 * leak never reveals usable secrets.
 */
export const generateToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** One-way hash for IP addresses stored in analytics (privacy). */
export const hashIp = (ip: string) =>
  createHash("sha256").update(`qubforms:${ip}`).digest("hex").slice(0, 32);

/** HMAC-SHA256 signature for webhook payloads (spec §5.5 `Qub-Signature`). */
export const hmacSign = (body: string, secret: string) =>
  `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
