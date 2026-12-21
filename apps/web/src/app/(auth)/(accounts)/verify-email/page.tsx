// app/(auth)/verify-email/page.tsx
"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResendVerificationEmailMutation,
  VerifyEmailMutation,
} from "@/mutations/auth";
import { AuthShell } from "@/components/auth/auth-shell";

const RESEND_COOLDOWN_SECONDS = 30;
const EASE = [0.22, 1, 0.36, 1] as const;

type View = "waiting" | "confirm" | "verifying" | "failed" | "success";

function StatusIcon({
  tone,
  children,
}: {
  tone: "lime" | "danger";
  children: React.ReactNode;
}) {
  return (
    <motion.span
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
      className={`flex size-14 items-center justify-center rounded-full ${
        tone === "lime"
          ? "bg-brand-lime text-brand-ink"
          : "bg-danger-soft text-danger-strong"
      }`}
    >
      {children}
    </motion.span>
  );
}

function EmailChip({ email }: { email: string }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full border border-border bg-background/60 px-4 py-2 text-sm font-semibold text-brand-ink">
      <span className="truncate">{email}</span>
    </span>
  );
}

const VerifyEmailPageContent = () => {
  const searchParams = useSearchParams();
  const email = searchParams.get("email");
  const token = searchParams.get("token");
  const router = useRouter();

  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const resendMutation = useMutation({
    mutationFn: ResendVerificationEmailMutation,
    onSuccess: (result) => {
      if (result.success) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
        toast.success("Verification email sent. Check your inbox.");
      } else {
        toast.error(
          result.errors.form?.[0] ??
            "Couldn't resend the email. Try again shortly.",
        );
      }
    },
    onError: () => {
      toast.error("Couldn't resend the email. Try again shortly.");
    },
  });

  const verifyMutation = useMutation({
    mutationFn: (t: string) => VerifyEmailMutation(t),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Email verified. You can now sign in.");
        router.push("/login?verified=true");
      }
    },
  });

  const result = verifyMutation.data;
  const failedMessage =
    result && !result.success
      ? (result.errors.form?.[0] ??
        result.errors.token?.[0] ??
        "This verification link is no longer valid.")
      : "This verification link is no longer valid.";

  let view: View;
  if (!token) view = "waiting";
  else if (verifyMutation.isIdle) view = "confirm";
  else if (verifyMutation.isPending) view = "verifying";
  else if (verifyMutation.isError || (result && !result.success))
    view = "failed";
  else view = "success";

  const shell: Record<
    View,
    {
      title: string;
      description: string;
      words: { text: string; color: string }[];
      blurb: string;
      back?: { href: string; label: string };
    }
  > = {
    waiting: {
      title: "Check your email",
      description: `We sent a verification link to ${email}. Open it to activate your account.`,
      words: [
        { text: "Check", color: "text-white" },
        { text: "inbox.", color: "text-brand-lime" },
      ],
      blurb: "One quick click and your account is ready.",
      back: { href: "/register", label: "Wrong email? Go back" },
    },
    confirm: {
      title: "Confirm your email",
      description: "Tap the button below to finish verifying your account.",
      words: [
        { text: "Almost", color: "text-white" },
        { text: "there.", color: "text-brand-lime" },
      ],
      blurb: "We ask for one click so link scanners can't use up your link.",
    },
    verifying: {
      title: "Verifying your email",
      description: "This may take a few moments.",
      words: [
        { text: "Hang", color: "text-white" },
        { text: "on.", color: "text-brand-lime" },
      ],
      blurb: "Checking your link now.",
    },
    failed: {
      title: "Link expired or invalid",
      description: failedMessage,
      words: [
        { text: "Link", color: "text-white" },
        { text: "expired.", color: "text-brand-lime" },
      ],
      blurb: "No stress. Try again or ask for a fresh link.",
    },
    success: {
      title: "Email verified",
      description: "Redirecting you to log in.",
      words: [
        { text: "You're", color: "text-white" },
        { text: "in.", color: "text-brand-lime" },
      ],
      blurb: "Your account is verified and ready to go.",
    },
  };

  const current = shell[view];

  return (
    <AuthShell
      title={current.title}
      description={current.description}
      words={current.words}
      blurb={current.blurb}
      back={current.back}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="flex flex-col items-start gap-4"
        >
          {view === "waiting" && (
            <Button
              size="lg"
              className="w-full gap-2 rounded-full"
              onClick={() => resendMutation.mutate()}
              isDisabled={cooldown > 0 || resendMutation.isPending}
            >
              <RotateCw
                className={`size-4 ${resendMutation.isPending ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
            </Button>
          )}

          {view === "confirm" && (
            <>
              <StatusIcon tone="lime">
                <MailCheck className="size-7" strokeWidth={1.75} />
              </StatusIcon>
              {email && <EmailChip email={email} />}
              <Button
                size="lg"
                className="w-full rounded-full"
                onClick={() => token && verifyMutation.mutate(token)}
              >
                Verify email
              </Button>
            </>
          )}

          {view === "verifying" && (
            <>
              <StatusIcon tone="lime">
                <Loader2 className="size-7 animate-spin" strokeWidth={1.75} />
              </StatusIcon>
              {email && <EmailChip email={email} />}
            </>
          )}

          {view === "failed" && (
            <>
              <StatusIcon tone="danger">
                <AlertCircle className="size-7" strokeWidth={1.75} />
              </StatusIcon>
              <Button
                size="lg"
                className="w-full rounded-full"
                onClick={() => token && verifyMutation.mutate(token)}
              >
                Try again
              </Button>
              <Link
                href={
                  email
                    ? `/verify-email?email=${encodeURIComponent(email)}`
                    : "/register"
                }
                className="inline-flex min-h-11 items-center self-center text-sm font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover"
              >
                Resend link
              </Link>
            </>
          )}

          {view === "success" && (
            <StatusIcon tone="lime">
              <CheckCircle2 className="size-7" strokeWidth={1.75} />
            </StatusIcon>
          )}
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
};

const VerifyEmailPage = () => (
  <Suspense fallback={null}>
    <VerifyEmailPageContent />
  </Suspense>
);

export default VerifyEmailPage;
