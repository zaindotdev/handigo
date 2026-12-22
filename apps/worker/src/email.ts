import { Resend } from "resend";
import type { EmailJobData } from "@handigo/jobs";

// Mirrors the light brand tokens in globals.css (email clients can't read CSS variables).
const c = {
  ink: "#10251f",
  inkSoft: "#1b3d32",
  lime: "#d2f36b",
  paper: "#f7f6f0",
  card: "#ffffff",
  text: "#1c1917",
  muted: "#57534e",
  border: "#d1d5db",
  primary: "#065f46",
  accent: "#ecfdf5",
  sand: "#f3d9b2",
};

const display = "'Bricolage Grotesque','Plus Jakarta Sans',Inter,Arial,sans-serif";
const sans = "Inter,Arial,sans-serif";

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

const p = (html: string) => `<p style="margin:0 0 16px;font-size:17px;line-height:1.6">${html}</p>`;

const note = (html: string, background = c.accent) =>
  `<div style="margin:24px 0 0;padding:16px 20px;background:${background};color:${c.ink};border-radius:8px;font-size:15px;line-height:1.55">${html}</div>`;

type Layout = {
  preview: string;
  headline: string;
  body: string;
  footer: string;
  cta?: { label: string; url: string };
};

function layout({ preview, headline, body, footer, cta }: Layout): string {
  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0"><tr><td bgcolor="${c.primary}" style="border-radius:8px"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:16px 32px;font-family:${sans};font-size:17px;font-weight:700;color:#ffffff;text-decoration:none">${escapeHtml(cta.label)}</a></td></tr></table><p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:${c.muted};word-break:break-all">Button not working? Paste this link into your browser:<br><a href="${escapeHtml(cta.url)}" style="color:${c.primary}">${escapeHtml(cta.url)}</a></p>`
    : "";

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><style>@media(max-width:480px){.pad{padding:28px 24px!important}.h1{font-size:32px!important}}</style></head><body style="margin:0;padding:0;background:${c.paper};font-family:${sans};color:${c.text}"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preview)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${c.paper}"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left"><tr><td class="pad" bgcolor="${c.ink}" style="padding:36px 40px;border-radius:14px 14px 0 0"><p style="margin:0 0 28px;font-family:${display};font-size:22px;font-weight:800;color:${c.lime}">Handigo</p><h1 class="h1" style="margin:0;font-family:${display};font-size:40px;line-height:1.1;letter-spacing:-0.02em;font-weight:800;color:#ffffff">${escapeHtml(headline)}</h1></td></tr><tr><td class="pad" bgcolor="${c.card}" style="padding:36px 40px;border:1px solid ${c.border};border-top:0;border-radius:0 0 14px 14px">${body}${button}</td></tr><tr><td style="padding:20px 8px;font-size:13px;line-height:1.5;color:${c.muted}">${escapeHtml(footer)}</td></tr></table></td></tr></table></body></html>`;
}

export function renderEmailJob(job: EmailJobData): { subject: string; html: string } {
  switch (job.type) {
    case "email-verification":
      return {
        subject: "One click to activate your Handigo account",
        html: layout({
          preview: "Confirm your email and you're in.",
          headline: "Confirm it's you.",
          body:
            p("Welcome to Handigo. You're one step away from an active account.") +
            p("Confirm your email address to finish setting up."),
          cta: { label: "Verify my email", url: job.verificationLink },
          footer: "Didn't sign up for Handigo? You can safely ignore this email.",
        }),
      };
    case "password-reset":
      return {
        subject: "Reset your Handigo password",
        html: layout({
          preview: "Your reset link expires in 30 minutes.",
          headline: "Let's get you back in.",
          body:
            p("We got a request to reset the password on your account.") +
            p("Choose a new one below. The link works for <strong>30 minutes</strong>."),
          cta: { label: "Choose a new password", url: job.resetLink },
          footer: "Didn't ask for this? Ignore this email and your password stays the same.",
        }),
      };
    case "password-changed":
      return {
        subject: "Your Handigo password was changed",
        html: layout({
          preview: "If this wasn't you, act now.",
          headline: "Password changed.",
          body:
            p("The password on your Handigo account was just updated.") +
            p("If that was you, there's nothing else to do.") +
            note("<strong>Wasn't you?</strong> Contact Handigo support immediately.", c.sand),
          footer: "This is a security notice about your Handigo account.",
        }),
      };
    case "technician-approved":
      return {
        subject: "You're verified. Start bidding on jobs",
        html: layout({
          preview: "Your technician verification was approved.",
          headline: "You're verified. Go get that job.",
          body:
            p(`Hi ${escapeHtml(job.firstName)},`) +
            p("Your technician verification is <strong>approved</strong>.") +
            note("You can now receive job requests and place bids."),
          footer: "You're getting this because you applied for technician verification on Handigo.",
        }),
      };
    case "technician-rejected":
      return {
        subject: "Action needed on your technician verification",
        html: layout({
          preview: "Your verification needs an update.",
          headline: "Almost there.",
          body:
            p(`Hi ${escapeHtml(job.firstName)},`) +
            p("We couldn't approve your verification yet. It needs an update.") +
            note(`<strong>What to fix:</strong> ${escapeHtml(job.reason)}`, c.sand) +
            `<div style="height:20px"></div>` +
            p("Update your details in Handigo and submit them again."),
          footer: "You're getting this because you applied for technician verification on Handigo.",
        }),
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
