import {
  answerToText,
  buildRecallValues,
  resolveRecall,
  type AnswerValue,
} from "@qub/shared";
import { env } from "../../env";
import { logger } from "../../lib/logger";
import { forms } from "../../db/schema/index";
import {
  sendRespondentNotificationEmail,
  sendSelfNotificationEmail,
} from "../email/index";
import type { SubmissionPayload } from "./webhook.service";

type FormRow = typeof forms.$inferSelect;

interface NotifyField {
  ref: string;
  title: string;
  type: string;
}

/**
 * Fire submission emails (spec §5.6): self-notifications with an answer summary
 * and a templated respondent notification (recall already piped). Failures are
 * logged, never thrown — a flaky SMTP host must not fail the respondent's submit.
 */
export async function sendSubmissionNotifications(
  form: FormRow,
  sub: SubmissionPayload,
  fields: NotifyField[],
): Promise<void> {
  const settings = form.settings;
  const logoUrl = settings.brandLogoUrl ?? undefined;

  if (settings.notifySelfEmails.length > 0) {
    const summary = fields
      .filter((f) => sub.answers[f.ref] != null)
      .map((f) => ({ label: f.title || f.type, value: answerToText(sub.answers[f.ref]) }));
    const resultsUrl = `${env.WEB_ORIGIN}/form/${form.id}/results?view=responses`;
    for (const email of settings.notifySelfEmails) {
      await sendSelfNotificationEmail(email, form.title, summary, resultsUrl, logoUrl).catch((err) =>
        logger.error({ err, email }, "self notification failed"),
      );
    }
  }

  const rn = settings.respondentNotification;
  if (rn.enabled && rn.toFieldId) {
    const answer = sub.answers[rn.toFieldId] as AnswerValue | undefined;
    const to = answer && "email" in answer ? answer.email : null;
    if (to) {
      const answersMap = new Map(Object.entries(sub.answers));
      const recall = buildRecallValues(answersMap, sub.variableValues);
      const subject = resolveRecall(rn.subject, recall);
      const body = resolveRecall(rn.body, recall);
      await sendRespondentNotificationEmail(to, subject, body, logoUrl).catch((err) =>
        logger.error({ err, to }, "respondent notification failed"),
      );
    }
  }
}
