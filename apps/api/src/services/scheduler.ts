import cron from "node-cron";
import { and, eq, isNotNull, lte, lt } from "drizzle-orm";
import { db } from "../db/client";
import { forms } from "../db/schema/index";
import { logger } from "../lib/logger";
import { processDueDeliveries } from "./integrations/webhook.service";
import { deleteIncompleteOlderThan } from "./public.service";
import { runDigests } from "./digest/digest.service";

/** Auto-close forms whose scheduled close time has passed (spec §2 node-cron). */
async function closeScheduledForms(): Promise<void> {
  const closed = await db
    .update(forms)
    .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
    .where(
      and(eq(forms.status, "published"), isNotNull(forms.closeAt), lte(forms.closeAt, new Date())),
    )
    .returning({ id: forms.id });
  if (closed.length > 0) logger.info({ count: closed.length }, "auto-closed scheduled forms");
}

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

/** Permanently delete forms that have been in the trash longer than 30 days. */
async function purgeExpiredTrash(): Promise<void> {
  const purged = await db
    .delete(forms)
    .where(and(isNotNull(forms.deletedAt), lt(forms.deletedAt, daysAgo(30))))
    .returning({ id: forms.id });
  if (purged.length > 0) logger.info({ count: purged.length }, "purged expired trashed forms");
}

/** Register the platform's recurring jobs. Called once at boot. */
export function startScheduler(): void {
  // Webhook delivery retries — every minute.
  cron.schedule("* * * * *", () => {
    void processDueDeliveries().catch((err) => logger.error({ err }, "delivery retry job failed"));
  });

  // Scheduled form closes — every 5 minutes.
  cron.schedule("*/5 * * * *", () => {
    void closeScheduledForms().catch((err) => logger.error({ err }, "close job failed"));
  });

  // Abandoned partial-response cleanup — daily at 03:00.
  cron.schedule("0 3 * * *", () => {
    void deleteIncompleteOlderThan(daysAgo(30)).catch((err) =>
      logger.error({ err }, "partial cleanup job failed"),
    );
  });

  // Scheduled activity digests — daily at 08:00 server time; the job decides
  // which workspaces/forms are due (spec §digest).
  cron.schedule("0 8 * * *", () => {
    void runDigests().catch((err) => logger.error({ err }, "digest job failed"));
  });

  // Purge expired trashed forms — daily at 03:30.
  cron.schedule("30 3 * * *", () => {
    void purgeExpiredTrash().catch((err) => logger.error({ err }, "trash purge job failed"));
  });

  logger.info("⏰ Scheduler started (webhook retries, form closes, cleanup, digests, trash purge)");
}
