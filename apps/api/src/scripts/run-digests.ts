import { pool } from "../db/client";
import { runDigests } from "../services/digest/digest.service";
import { logger } from "../lib/logger";

/** Manual digest run. Usage: tsx src/scripts/run-digests.ts [ISO-datetime] */
async function main() {
  const arg = process.argv[2];
  const now = arg ? new Date(arg) : new Date();
  const result = await runDigests(now);
  logger.info(result, `digest run for ${now.toISOString()}`);
  await pool.end();
}

main().catch(async (err) => {
  logger.error({ err }, "manual digest run failed");
  await pool.end();
  process.exit(1);
});
