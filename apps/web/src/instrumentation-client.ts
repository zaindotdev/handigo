import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (process.env.NODE_ENV === "production" && dsn && !Sentry.getClient()) {
  Sentry.init({
    dsn,
    enabled: true,
    tracesSampleRate: Number(
      process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0.05,
    ),
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
