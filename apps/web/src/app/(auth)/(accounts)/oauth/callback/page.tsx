"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { CircleAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { LinkButton } from "@/components/ui/button";
import { SocialLoginExchangeMutation } from "@/mutations/auth";
import { homeForRole, isAllowedRouteForRole } from "@/lib/role-routing";

const EASE = [0.22, 1, 0.36, 1] as const;

function isSafeRedirect(path: string) {
  return path.startsWith("/") && !path.startsWith("//");
}

function CallbackShell({ error }: { error: string | null }) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-screen w-full flex-col items-center overflow-hidden bg-brand-paper px-4 pb-10 pt-6 sm:px-6">
        {/* Same wordmark pill as the onboarding top bar */}
        <header className="flex h-14 w-fit items-center rounded-full border border-border bg-background/85 px-6 shadow-lg backdrop-blur-xl sm:h-16 sm:px-8">
          <Link
            href="/"
            className="flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-display text-xl font-extrabold tracking-[-.04em] text-foreground">
              Handigo<span className="text-primary">.</span>
            </span>
          </Link>
        </header>

        <div className="flex w-full flex-1 items-center justify-center">
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            role={error ? "alert" : "status"}
            aria-live={error ? "assertive" : "polite"}
            className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-brand-ink p-6 text-white sm:p-10"
          >
            <div
              aria-hidden
              className="absolute -end-16 -top-20 size-56 rounded-full bg-brand-lime/15 blur-2xl"
            />

            <div className="relative">
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                {error ? (
                  <CircleAlert
                    className="size-7"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                ) : (
                  <Loader2
                    className="size-7 animate-spin motion-reduce:animate-none"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                )}
              </span>

              {error ? (
                <>
                  <h1 className="mt-6 text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl">
                    Couldn&apos;t{" "}
                    <span className="text-brand-lime">log you in.</span>
                  </h1>
                  <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
                    {error}
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <LinkButton
                      href="/login"
                      variant="on-dark"
                      size="lg"
                      className="rounded-full"
                    >
                      Return to login
                    </LinkButton>
                    <Link
                      href="/"
                      className="inline-flex min-h-12 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:border-brand-lime hover:text-brand-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Back to home
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <h1 className="mt-6 text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl">
                    Signing you <span className="text-brand-lime">in.</span>
                  </h1>
                  <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
                    Hold on a moment while we finish your login.
                  </p>
                </>
              )}
            </div>
          </motion.section>
        </div>
      </main>
    </MotionConfig>
  );
}

function SocialCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const started = useRef(false);
  const code = searchParams.get("code");
  const [error, setError] = useState<string | null>(() =>
    code ? null : "The social login response is missing its code.",
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const redirect = searchParams.get("redirect") || "";
    if (!code) return;

    void SocialLoginExchangeMutation(code).then((result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Social login failed.");
        return;
      }
      if (!result.data.user.hadOnboarded) {
        toast.success(
          "Social sign-up completed. Finish setting up your profile.",
        );
        router.replace(
          `/onboarding?role=${encodeURIComponent(result.data.user.role)}`,
        );
        return;
      }
      const target =
        isSafeRedirect(redirect) &&
        isAllowedRouteForRole(redirect, result.data.user.role)
          ? redirect
          : homeForRole(result.data.user.role);
      toast.success("Welcome back.");
      router.replace(target);
    });
  }, [code, router, searchParams]);

  return <CallbackShell error={error} />;
}

export default function SocialCallbackPage() {
  // The same card is the Suspense fallback, so there is no blank flash
  return (
    <Suspense fallback={<CallbackShell error={null} />}>
      <SocialCallbackContent />
    </Suspense>
  );
}