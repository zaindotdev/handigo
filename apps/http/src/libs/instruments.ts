import * as Sentry from "@sentry/bun";

export const isSentryEnabled =
  process.env.NODE_ENV === "production" && Boolean(process.env.SENTRY_DSN);

if (isSentryEnabled && !Sentry.getClient()) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    enabled: true,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.05),
  });
}
