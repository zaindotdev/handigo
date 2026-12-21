import { Resend } from "resend";
import type { EmailJobData } from "@handigo/jobs";
import { emailTheme as theme } from "./email-theme";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!,
  );
}

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><style>@media(prefers-color-scheme:dark){body{background:${theme.darkBackground}!important;color:${theme.darkForeground}!important}.panel{background:${theme.darkSurface}!important;border-color:${theme.darkBorder}!important}.muted{color:${theme.darkMutedForeground}!important}.action{background:${theme.darkPrimary}!important;color:${theme.darkOnPrimary}!important}}@media(max-width:400px){.panel{padding:24px!important}}</style></head><body style="margin:0;background:${theme.background};font-family:Inter,Arial,sans-serif;color:${theme.foreground};font-size:16px;line-height:1.6"><div style="max-width:560px;margin:0 auto;padding:24px 16px"><p style="font-family:'Bricolage Grotesque',Inter,Arial,sans-serif;font-size:20px;font-weight:600">Handigo</p><div class="panel" style="background:${theme.surface};border:1px solid ${theme.border};border-radius:14px;padding:32px"><h1 style="margin:0 0 24px;font-family:'Bricolage Grotesque',Inter,Arial,sans-serif;font-size:28px;line-height:1.2;font-weight:600">${escapeHtml(title)}</h1>${body}${cta ? `<p style="margin-top:24px"><a class="action" href="${escapeHtml(cta.url)}" style="display:inline-block;background:${theme.primary};color:${theme.onPrimary};border-radius:10px;padding:12px 20px;font-weight:600;text-decoration:none">${escapeHtml(cta.label)}</a></p>` : ""}</div><p class="muted" style="color:${theme.mutedForeground};font-size:14px">Handigo account update</p></div></body></html>`;
}

export function renderEmailJob(job: EmailJobData): { subject: string; html: string } {
  switch (job.type) {
    case "email-verification":
      return {
        subject: "Verify your email",
        html: layout(
          "Verify your email",
          "<p>Thanks for signing up. Confirm your email address to activate your account.</p>",
          { label: "Verify email", url: job.verificationLink },
        ),
      };
    case "password-reset":
      return {
        subject: "Reset your password",
        html: layout(
          "Reset your password",
          "<p>We received a request to reset your password. This link expires in 30 minutes.</p>",
          { label: "Reset password", url: job.resetLink },
        ),
      };
    case "password-changed":
      return {
        subject: "Your password was changed",
        html: layout(
          "Your password was changed",
          "<p>Your account password was changed. If this wasn't you, contact support immediately.</p>",
        ),
      };
    case "technician-approved":
      return {
        subject: "Your technician verification was approved",
        html: layout(
          "You're verified!",
          `<p>Hi ${escapeHtml(job.firstName)}, your technician verification was approved. You can now receive job requests and place bids.</p>`,
        ),
      };
    case "technician-rejected":
      return {
        subject: "Action needed: technician verification",
        html: layout(
          "Verification update needed",
          `<p>Hi ${escapeHtml(job.firstName)}, your verification needs an update.</p><p><strong>Reason:</strong> ${escapeHtml(job.reason)}</p>`,
        ),
      };
  }
}

export async function sendQueuedEmail(job: EmailJobData): Promise<void> {
  if (!job.to.includes("@")) throw new Error("Invalid email recipient");
  const resend = new Resend(requireEnv("RESEND_API_KEY"));
  const message = renderEmailJob(job);
  const { error } = await resend.emails.send({
    from: requireEnv("FROM_EMAIL"),
    to: job.to,
    ...message,
  });
  if (error) throw new Error(error.message);
}
