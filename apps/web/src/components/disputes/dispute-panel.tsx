"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { ArrowRight, Loader2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GetMeQuery } from "@/mutations/auth";
import {
  cancelDispute,
  createDispute,
  type Dispute,
} from "@/mutations/dispute";
import { cn } from "@/lib/utils";

const MotionOverlay = motion.create(ModalOverlay);
const MotionModal = motion.create(Modal);

const EASE = [0.22, 1, 0.36, 1] as const;

const REASONS = [
  "Work not finished",
  "Poor quality",
  "Pro did not show up",
  "Price changed",
  "Something else",
];

const STEPS = ["Reason", "Details", "Review"] as const;
const HEADINGS = ["What went wrong?", "Tell us more", "Ready to send?"];
const STAGES = ["Opened", "In review", "Resolved"] as const;

const DETAILS_MAX = 500;

// OPEN is the only status I know. Anything mentioning review counts as
// in review, and every other status counts as finished.
function disputeStage(status: string) {
  if (status === "OPEN") return 0;
  if (status.includes("REVIEW")) return 1;
  return 2;
}

export function DisputePanel({
  serviceRequestId,
  requestStatus,
  dispute,
}: {
  serviceRequestId: string;
  requestStatus: string;
  dispute: Dispute | null;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [showFull, setShowFull] = useState(false);

  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["auth-me"], queryFn: GetMeQuery });

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: ["serviceRequest", serviceRequestId],
    });

  // The API takes one string, so the reason and details are joined.
  const fullReason = `${category}\n\n${details.trim()}`;

  const create = useMutation({
    mutationFn: () => createDispute(serviceRequestId, fullReason),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Dispute submitted for admin review.");
        setOpen(false);
        void refresh();
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not open the dispute.");
      }
    },
  });

  const cancel = useMutation({
    mutationFn: () => cancelDispute(dispute!.id),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Dispute cancelled.");
        void refresh();
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not cancel the dispute.");
      }
    },
  });

  const openSheet = () => {
    setStep(0);
    setCategory("");
    setDetails("");
    setOpen(true);
  };

  const canContinue =
    step === 0 ? category !== "" : step === 1 ? details.trim().length >= 10 : true;

  if (!dispute && !["IN_PROGRESS", "COMPLETED"].includes(requestStatus))
    return null;

  /* Existing dispute: compact status card */
  if (dispute) {
    const stage = disputeStage(dispute.status);
    const isOpen = dispute.status === "OPEN";
    const canCancel =
      isOpen && me.data?.success && dispute.openedById === me.data.data.id;
    const long = dispute.reason.length > 160;

    return (
      <section
        aria-labelledby="dispute-heading"
        className="rounded-3xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger-strong">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <h2
              id="dispute-heading"
              className="font-heading text-lg font-semibold"
            >
              Dispute
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isOpen
                ? "bg-danger-soft text-danger-strong"
                : "bg-brand-ink text-white"
            }`}
          >
            {dispute.status.replaceAll("_", " ")}
          </span>
        </div>

        <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Dispute progress">
          {STAGES.map((label, i) => (
            <li key={label} aria-current={i === stage ? "step" : undefined}>
              <span
                className={`block h-2 rounded-full ${
                  i < stage
                    ? "bg-primary"
                    : i === stage
                      ? "bg-brand-lime"
                      : "bg-foreground/10"
                }`}
              />
              <span
                className={`mt-2 block text-xs font-semibold ${
                  i === stage ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {label}
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-5">
          <p
            className={`whitespace-pre-wrap text-sm leading-6 text-muted-foreground ${
              !showFull && long ? "line-clamp-3" : ""
            }`}
          >
            {dispute.reason}
          </p>
          {long && (
            <button
              type="button"
              aria-expanded={showFull}
              onClick={() => setShowFull((v) => !v)}
              className="min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline"
            >
              {showFull ? "Show less" : "Show more"}
            </button>
          )}
        </div>

        {dispute.resolution && (
          <div className="mt-3 rounded-2xl bg-brand-lime/20 p-4">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-brand-ink/65">
              Decision
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-brand-ink">
              {dispute.resolution}
            </p>
          </div>
        )}

        {canCancel && (
          <Button
            variant="outline"
            className="mt-4"
            isDisabled={cancel.isPending}
            onPress={() => cancel.mutate()}
          >
            {cancel.isPending && <Loader2 className="animate-spin" />}
            Cancel dispute
          </Button>
        )}
      </section>
    );
  }

  /* No dispute: slim entry row and the 3 step bottom sheet */
  return (
    <>
      <section
        aria-label="Dispute"
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-4 sm:px-6"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-foreground/5 text-foreground/70">
            <ShieldAlert className="size-5" aria-hidden />
          </span>
          <p className="font-heading text-lg font-semibold">
            Something wrong with this job?
          </p>
        </div>
        <Button variant="outline" onPress={openSheet}>
          Open a dispute
        </Button>
      </section>

      <AnimatePresence>
        {open && (
          <MotionOverlay
            isOpen
            onOpenChange={setOpen}
            isDismissable
            className="fixed inset-0 z-50 flex items-end justify-center bg-brand-ink/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <MotionModal
              className="w-full max-w-xl outline-none"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <AriaDialog
                aria-label="Open a dispute"
                className="flex max-h-[92dvh] flex-col rounded-t-4xl bg-background px-5 pt-3 shadow-2xl outline-none sm:px-6"
              >
                <span
                  className="mx-auto mb-4 block h-1 w-10 shrink-0 rounded-full bg-foreground/15"
                  aria-hidden
                />

                <div className="flex shrink-0 items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
                      Step {step + 1} of {STEPS.length} · {STEPS[step]}
                    </p>
                    <Heading
                      slot="title"
                      className="mt-1 font-display text-3xl font-extrabold tracking-[-.04em]"
                    >
                      {HEADINGS[step]}
                    </Heading>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-5" aria-hidden />
                  </button>
                </div>

                <div
                  className="mt-5 grid shrink-0 grid-cols-3 gap-1.5"
                  role="img"
                  aria-label={`Step ${step + 1} of ${STEPS.length}`}
                >
                  {STEPS.map((label, i) => (
                    <span
                      key={label}
                      className={`h-1.5 rounded-full transition-colors ${
                        i <= step ? "bg-primary" : "bg-foreground/10"
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-6 min-h-40 flex-1 overflow-y-auto pb-2">
                  {step === 0 && (
                    <div
                      role="radiogroup"
                      aria-label="Reason for the dispute"
                      className="flex flex-wrap gap-2"
                    >
                      {REASONS.map((item) => {
                        const selected = category === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setCategory(item)}
                            className={`min-h-11 cursor-pointer rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              selected
                                ? "border-brand-ink bg-brand-ink text-white"
                                : "border-border bg-card text-foreground hover:border-brand-lime"
                            }`}
                          >
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {step === 1 && (
                    <div>
                      <label
                        htmlFor="dispute-details"
                        className="text-sm font-semibold"
                      >
                        What happened, and what outcome do you want?
                      </label>
<div className="relative">
                                <Textarea
                                  id="post-job-description"
                                  value={details}
                                  maxLength={DETAILS_MAX}
                                  aria-invalid={details.length > DETAILS_MAX}
                                  aria-describedby="post-job-description-count"
                                  onChange={(event) =>
                                    setDetails(event.currentTarget.value)
                                  }
                                  placeholder="What's wrong? Anything to bring?"
                                  rows={4}
                                  className="resize-none rounded-3xl px-5 pb-9 pt-3"
                                />
                                <span
                                  id="post-job-description-count"
                                  className={cn(
                                    "pointer-events-none absolute bottom-3 inset-e-5 text-xs font-medium tabular-nums transition-colors",
                                    details.length > DETAILS_MAX
                                      ? "text-danger-strong"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {details.length.toLocaleString("en-US")} /{" "}
                                  {DETAILS_MAX.toLocaleString("en-US")}
                                </span>
                              </div>
                    </div>
                  )}

                  {step === 2 && (
                    <dl className="space-y-4">
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                          Reason
                        </dt>
                        <dd className="mt-2">
                          <span className="rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-ink">
                            {category}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                          Details
                        </dt>
                        <dd className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6">
                          {details}
                        </dd>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        An admin reviews the job record and contacts you if
                        needed.
                      </p>
                    </dl>
                  )}
                </div>

                <div className="flex shrink-0 gap-2 border-t border-border pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
                  {step > 0 && (
                    <Button
                      variant="outline"
                      onPress={() => setStep((s) => s - 1)}
                    >
                      Back
                    </Button>
                  )}
                  {step < STEPS.length - 1 ? (
                    <Button
                      size="lg"
                      className="flex-1"
                      isDisabled={!canContinue}
                      onPress={() => setStep((s) => s + 1)}
                    >
                      Continue <ArrowRight aria-hidden />
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      className="flex-1"
                      isDisabled={create.isPending}
                      onPress={() => create.mutate()}
                    >
                      {create.isPending && <Loader2 className="animate-spin" />}
                      Submit dispute
                    </Button>
                  )}
                </div>
              </AriaDialog>
            </MotionModal>
          </MotionOverlay>
        )}
      </AnimatePresence>
    </>
  );
}