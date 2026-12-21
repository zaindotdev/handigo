"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";
import { CircleAlert } from "lucide-react";
import "./globals.css";
import { heading, body, urdu } from "@/lib/fonts";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en" className={`${heading.variable} ${body.variable} ${urdu.variable}`}>
      <body className="bg-background text-foreground">
        <main className="mx-auto w-full max-w-7xl grid min-h-dvh place-items-center px-4 py-16">
          <div className="max-w-lg space-y-5 text-center">
            <CircleAlert aria-hidden="true" className="mx-auto size-12 text-danger-strong" />
            <h1 className="font-heading text-h1 font-semibold">This page could not load</h1>
            <p className="text-muted-foreground">
              Try again to return to Handigo. Your submitted job records are unchanged.
            </p>
            <button
              type="button"
              onClick={reset}
              className="min-h-11 cursor-pointer rounded-md bg-primary px-5 py-3 font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover"
            >
              Try again
            </button>
            <Link
              href="/"
              className="ms-4 inline-flex min-h-11 items-center text-primary underline underline-offset-4"
            >
              Return home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
