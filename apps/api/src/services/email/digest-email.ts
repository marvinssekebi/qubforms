import type { ActiveCadence } from "../digest/schedule";
import { env } from "../../env";
import { escapeHtml, layout, send } from "./index";

export interface DigestFormStat {
  formId: string;
  title: string;
  /** Completed responses in the current window. */
  responses: number;
  /** completed ÷ started in the window, 0..1; null when nothing started. */
  completionRate: number | null;
  /** % change in responses vs the previous window; null on first send. */
  trendPct: number | null;
}

export interface DigestPayload {
  to: string;
  cadence: ActiveCadence;
  /** Workspace name (roll-up) or form title (single-form digest). */
  scopeLabel: string;
  /** Single form → /results link target; used for the empty-state nudge. */
  shareUrl: string;
  stats: DigestFormStat[];
}

const CADENCE_WORD: Record<ActiveCadence, string> = {
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly",
};

/** Natural period phrase for body copy ("today" reads better than "this daily"). */
const PERIOD_PHRASE: Record<ActiveCadence, string> = {
  daily: "today",
  weekly: "this week",
  monthly: "this month",
};

function rateText(rate: number | null): string {
  return rate == null ? "—" : `${Math.round(rate * 100)}%`;
}

function trendText(pct: number | null): string {
  if (pct == null) return "";
  const arrow = pct >= 0 ? "▲" : "▼";
  return ` ${arrow} ${Math.abs(Math.round(pct))}%`;
}

/**
 * Compose + send a digest. Sends even when every form is zero (empty digests
 * carry a share nudge — spec decision). Throws on transport failure so the
 * caller can decide whether to advance the watermark.
 */
export async function sendDigestEmail(payload: DigestPayload): Promise<void> {
  const word = CADENCE_WORD[payload.cadence];
  const phrase = PERIOD_PHRASE[payload.cadence];
  const total = payload.stats.reduce((n, s) => n + s.responses, 0);
  const subject = `Your ${word} Qub-Forms digest — ${payload.scopeLabel}`;

  if (total === 0) {
    const body = `<p>No new responses ${phrase} for <strong>${escapeHtml(payload.scopeLabel)}</strong>.</p>
      <p>Share your form to start collecting answers.</p>`;
    await send({
      to: payload.to,
      subject,
      text: `No new responses ${phrase} for ${payload.scopeLabel}. Share your form: ${payload.shareUrl}`,
      html: layout(`Your ${word} digest`, body, { label: "Share your form", url: payload.shareUrl }),
    });
    return;
  }

  const rows = payload.stats
    .map((s) => {
      const url = `${env.WEB_ORIGIN}/form/${s.formId}/results?view=responses`;
      return `<tr>
        <td style="padding:6px 12px 6px 0"><a href="${url}" style="color:#0b0b0c;font-weight:600;text-decoration:none">${escapeHtml(s.title)}</a></td>
        <td style="padding:6px 12px 6px 0;text-align:right">${s.responses}${trendText(s.trendPct)}</td>
        <td style="padding:6px 0;text-align:right;color:#78716c">${rateText(s.completionRate)}</td>
      </tr>`;
    })
    .join("");
  const header = `<tr><td style="padding:0 12px 8px 0;color:#a8a29e;font-size:12px">Form</td>
    <td style="padding:0 12px 8px 0;text-align:right;color:#a8a29e;font-size:12px">Responses</td>
    <td style="padding:0 0 8px 0;text-align:right;color:#a8a29e;font-size:12px">Completion</td></tr>`;
  const text = payload.stats
    .map((s) => `${s.title}: ${s.responses} responses, ${rateText(s.completionRate)} completion`)
    .join("\n");

  await send({
    to: payload.to,
    subject,
    text: `${payload.scopeLabel} — ${phrase}:\n\n${text}`,
    html: layout(
      `Your ${word} digest`,
      `<p style="color:#57534e;font-size:14px">${escapeHtml(payload.scopeLabel)} — ${phrase}.</p>
       <table style="border-collapse:collapse;font-size:14px;width:100%">${header}${rows}</table>`,
    ),
  });
}
