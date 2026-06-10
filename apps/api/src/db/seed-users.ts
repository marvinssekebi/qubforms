import { pool } from "./client";
import { isProd } from "../env";
import { signup } from "../services/auth.service";
import { AppError } from "../http/errors";
import { logger } from "../lib/logger";

/**
 * Seeds 5 standalone accounts (3 "admin", 2 "user") through the same `signup`
 * service the app uses (spec §2) — no raw fixtures. Each account becomes the
 * owner of its own workspace, exactly as a real signup would. The admin/user
 * distinction is purely naming here: QubForms has no global admin role, only
 * per-workspace roles (owner/admin/member).
 *
 * Run: pnpm --filter @qub/api db:seed:users
 */
const SHARED_PASSWORD = "QubForms123";

interface SeedUser {
  name: string;
  email: string;
}

const SEED_USERS: SeedUser[] = [
  { name: "Admin One", email: "admin1@qubforms.test" },
  { name: "Admin Two", email: "admin2@qubforms.test" },
  { name: "Admin Three", email: "admin3@qubforms.test" },
  { name: "User One", email: "user1@qubforms.test" },
  { name: "User Two", email: "user2@qubforms.test" },
  { name: "Maya Patel", email: "maya.patel@qubforms.test" },
  { name: "Liam O'Brien", email: "liam.obrien@qubforms.test" },
  { name: "Sofia Rossi", email: "sofia.rossi@qubforms.test" },
  { name: "Noah Kim", email: "noah.kim@qubforms.test" },
  { name: "Amara Okafor", email: "amara.okafor@qubforms.test" },
];

/**
 * Decides what to do when `signup` rejects because the email already exists.
 *
 * This is the one real design decision in this script: it controls whether the
 * seed is idempotent (safe to re-run) or strict (fails loudly on duplicates).
 *
 * Trade-offs to consider:
 *   - Skip-and-continue: re-running the script "tops up" missing accounts and
 *     ignores ones that already exist. Friendly for local dev, but silently
 *     hides the case where you *meant* to create a fresh account.
 *   - Abort: any duplicate stops the whole run (like the existing seed.ts).
 *     Safer against accidental clobbering, but annoying to re-run.
 *
 * @param user  The account that triggered the conflict.
 * @param err   The error thrown by `signup` (a `conflict` AppError for
 *              duplicates; anything else is an unexpected failure).
 * @returns     "skip" to continue to the next user, or throw to abort the run.
 *
 * Policy: idempotent on duplicates only. A `conflict` (409) means the account
 * already exists, so we skip it and keep going — re-running the seed safely
 * tops up any missing accounts. Any other error is unexpected (DB down, a
 * validation failure, etc.) and aborts the run so it can't be silently hidden.
 */
function handleExisting(_user: SeedUser, err: unknown): "skip" {
  if (err instanceof AppError && err.code === "conflict") return "skip";
  throw err;
}

async function main() {
  // Fixed demo credentials — never seed a production DB unless explicitly forced.
  if (isProd && process.env.ALLOW_PROD_SEED !== "true") {
    logger.error(
      "Refusing to seed users: NODE_ENV=production. Set ALLOW_PROD_SEED=true to override.",
    );
    await pool.end();
    process.exit(1);
  }

  let created = 0;
  let skipped = 0;

  for (const u of SEED_USERS) {
    try {
      await signup(
        {
          name: u.name,
          email: u.email,
          password: SHARED_PASSWORD,
          workspaceName: `${u.name}'s workspace`,
        },
        { userAgent: "seed-users-script", ip: "127.0.0.1" },
      );
      created += 1;
      logger.info(`✅ Created ${u.email} / ${SHARED_PASSWORD}`);
    } catch (err) {
      handleExisting(u, err);
      skipped += 1;
      logger.warn(`↩️  Skipped existing ${u.email}`);
    }
  }

  logger.info(`Done. ${created} created, ${skipped} skipped, password: ${SHARED_PASSWORD}`);
  await pool.end();
}

main().catch(async (err) => {
  logger.error({ err }, "User seed failed");
  await pool.end();
  process.exit(1);
});
