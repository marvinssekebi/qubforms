import { BRAND_NAME, BRAND_TAGLINE } from "@qub/shared";
import { env } from "../../env";
import { createTransport, type EmailMessage } from "./transport";

const transport = createTransport();

/**
 * Minimal branded HTML wrapper for transactional emails. When `logoUrl` is
 * given (a form's own logo), it replaces the Qub-Forms wordmark in the header
 * so submission emails carry the creator's branding; the footer attribution
 * stays. `logoUrl` is escaped because it lands in an HTML `src` attribute.
 */
export function layout(
  title: string,
  bodyHtml: string,
  cta?: { label: string; url: string },
  logoUrl?: string | null,
) {
  const button = cta
    ? `<a href="${cta.url}" style="display:inline-block;background:#0b0b0c;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;margin:8px 0">${cta.label}</a>`
    : "";
  const header = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(BRAND_NAME)}" style="max-height:48px;max-width:200px;object-fit:contain;display:block">`
    : `<div style="font-size:20px;font-weight:800;letter-spacing:-0.02em">${BRAND_NAME}</div>`;
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Inter,Arial,sans-serif;color:#1c1c1e">
  <div style="max-width:520px;margin:0 auto;padding:32px">
    ${header}
    <div style="background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:28px;margin-top:16px">
      <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
      ${bodyHtml}
      ${button}
    </div>
    <p style="color:#a8a29e;font-size:12px;margin-top:16px">${BRAND_NAME} — ${BRAND_TAGLINE}</p>
  </div></body></html>`;
}

export async function send(msg: EmailMessage) {
  await transport.send(msg);
}

export async function sendVerificationEmail(to: string, token: string) {
  const url = `${env.WEB_ORIGIN}/verify-email/${token}`;
  await send({
    to,
    subject: `Verify your ${BRAND_NAME} email`,
    text: `Confirm your email to finish setting up your account:\n${url}`,
    html: layout(
      "Confirm your email",
      `<p>Welcome to ${BRAND_NAME}! Confirm your email to activate your account.</p>`,
      { label: "Verify email", url },
    ),
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const url = `${env.WEB_ORIGIN}/reset-password/${token}`;
  await send({
    to,
    subject: `Reset your ${BRAND_NAME} password`,
    text: `Reset your password using this link (valid for 1 hour):\n${url}`,
    html: layout(
      "Reset your password",
      `<p>We received a request to reset your password. This link is valid for 1 hour. If you didn't request it, you can ignore this email.</p>`,
      { label: "Reset password", url },
    ),
  });
}

/** Self-notification to the creator on each submission (spec §5.6). */
export async function sendSelfNotificationEmail(
  to: string,
  formTitle: string,
  summary: { label: string; value: string }[],
  resultsUrl: string,
  logoUrl?: string | null,
) {
  const rows = summary
    .map(
      (s) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#78716c;vertical-align:top">${escapeHtml(s.label)}</td><td style="padding:6px 0">${escapeHtml(s.value) || "—"}</td></tr>`,
    )
    .join("");
  const textLines = summary.map((s) => `${s.label}: ${s.value || "—"}`).join("\n");
  await send({
    to,
    subject: `New response to "${formTitle}"`,
    text: `You received a new response to "${formTitle}":\n\n${textLines}\n\n${resultsUrl}`,
    html: layout(
      `New response to "${escapeHtml(formTitle)}"`,
      `<table style="border-collapse:collapse;font-size:14px;margin-bottom:12px">${rows}</table>`,
      { label: "View in results", url: resultsUrl },
      logoUrl,
    ),
  });
}

/** Templated notification to the respondent (spec §5.6), recall already piped. */
export async function sendRespondentNotificationEmail(
  to: string,
  subject: string,
  body: string,
  logoUrl?: string | null,
) {
  const html = body
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  await send({
    to,
    subject: subject || "Thanks for your response",
    text: body,
    html: layout(subject || "Thanks for your response", html, undefined, logoUrl),
  });
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendWorkspaceInviteEmail(
  to: string,
  workspaceName: string,
  token: string,
) {
  const url = `${env.WEB_ORIGIN}/invites/${token}`;
  await send({
    to,
    subject: `You're invited to ${workspaceName} on ${BRAND_NAME}`,
    text: `You've been invited to join ${workspaceName}. Accept here:\n${url}`,
    html: layout(
      `Join ${workspaceName}`,
      `<p>You've been invited to collaborate on ${BRAND_NAME}.</p>`,
      { label: "Accept invite", url },
    ),
  });
}
