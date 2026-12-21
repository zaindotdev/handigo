"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  Loader2,
  Mail,
  User,
} from "lucide-react";

import { ErrorState } from "@/components/ui/data-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  getAdminDispute,
  resolveAdminDispute,
  startDisputeReview,
} from "@/mutations/admin";

const EASE = [0.22, 1, 0.36, 1] as const;

const STATUS_STYLE: Record<string, string> = {
  OPEN: "bg-danger-soft text-danger-strong",
  UNDER_REVIEW: "bg-brand-lime text-brand-ink",
  RESOLVED: "bg-primary text-primary-foreground",
  REJECTED: "bg-brand-ink text-white",
  CANCELLED: "bg-muted text-muted-foreground",
};

const STAGES = ["Opened", "In review", "Decided"] as const;

function stageIndex(status: string): number | null {
  if (status === "OPEN") return 0;
  if (status === "UNDER_REVIEW") return 1;
  if (status === "RESOLVED" || status === "REJECTED") return 2;
  return null; // cancelled
}

type Person = {
  firstName?: string;
  lastName?: string;
  email?: string;
} | null;

function initials(person: Person | undefined) {
  const text = `${person?.firstName?.[0] ?? ""}${person?.lastName?.[0] ?? ""}`;
  return text.toUpperCase() || "?";
}

function PersonTile({
  role,
  person,
}: {
  role: string;
  person?: Person;
}) {
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(" ");

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-muted/50 p-4">
      <span
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
        aria-hidden
      >
        {initials(person)}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
          {role}
        </p>
        <p className="mt-0.5 truncate font-heading text-base font-semibold">
          {name || <span className="text-muted-foreground">Not assigned</span>}
        </p>
        {person?.email && (
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <Mail className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{person.email}</span>
          </p>
        )}
      </div>
    </div>
  );
}

const chipClass =
  "inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-muted-foreground";

export default function AdminDisputeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [resolution, setResolution] = useState("");

  const query = useQuery({
    queryKey: ["admin-dispute", id],
    queryFn: () => getAdminDispute(id),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-dispute", id] });
    void queryClient.invalidateQueries({ queryKey: ["admin-disputes"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const review = useMutation({
    mutationFn: () => startDisputeReview(id),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Dispute moved to review.");
        refresh();
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not start the review.");
      }
    },
  });

  const resolve = useMutation({
    mutationFn: (status: "RESOLVED" | "REJECTED") =>
      resolveAdminDispute(id, status, resolution.trim()),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Final decision saved.");
        setResolution("");
        refresh();
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not save the decision.");
      }
    },
  });

  if (query.isLoading) {
    return (
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div
          className="mx-auto w-full max-w-6xl space-y-4 px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8"
          role="status"
          aria-label="Loading record"
        >
          <Skeleton className="h-11 w-28 rounded-full" />
          <Skeleton className="h-16 w-3/4 rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
          <Skeleton className="h-56 w-full rounded-3xl" />
        </div>
      </main>
    );
  }

  if (!query.data?.success) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="This record could not load"
          onRetry={() => {
            void query.refetch();
          }}
        />
      </main>
    );
  }

  const dispute = query.data.data;
  const stage = stageIndex(dispute.status);
  const isFinal = ["RESOLVED", "REJECTED", "CANCELLED"].includes(
    dispute.status,
  );
  const opener = [dispute.openedBy?.firstName, dispute.openedBy?.lastName]
    .filter(Boolean)
    .join(" ");
  const resolutionReady = resolution.trim().length >= 10;

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <Link
              href="/a/disputes"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Disputes
            </Link>

            <div className="mt-6">
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Dispute record
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    STATUS_STYLE[dispute.status] ??
                    "bg-foreground/5 text-foreground"
                  }`}
                >
                  {dispute.status.replaceAll("_", " ")}
                </span>
              </div>
              <h1 className="mt-4 break-words font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                {dispute.serviceRequest?.title ?? "Job dispute"}
              </h1>

              <ul className="mt-5 flex flex-wrap gap-2">
                <li className={chipClass}>
                  <CalendarClock className="size-3.5 text-primary" aria-hidden />
                  Opened {new Date(dispute.createdAt).toLocaleString("en-PK")}
                </li>
                <li className={chipClass}>
                  <User className="size-3.5 text-primary" aria-hidden />
                  By {opener || "a participant"}
                </li>
              </ul>
            </div>
          </motion.header>

          {/* Progress */}
          <motion.section
            aria-label="Dispute progress"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="mt-10 rounded-3xl border border-border bg-card p-5 sm:p-6"
          >
            <ol className="grid grid-cols-3 gap-2">
              {STAGES.map((label, i) => {
                const done = stage !== null && (i < stage || stage === 2);
                const current = stage !== null && i === stage && stage !== 2;
                return (
                  <li
                    key={label}
                    aria-current={current ? "step" : undefined}
                  >
                    <span
                      className={`block h-2 rounded-full ${
                        done
                          ? "bg-primary"
                          : current
                            ? "bg-brand-lime"
                            : "bg-foreground/10"
                      }`}
                    />
                    <span
                      className={`mt-2 block text-xs font-semibold ${
                        current
                          ? "text-foreground"
                          : done
                            ? "text-primary"
                            : "text-muted-foreground"
                      }`}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
            {stage === null && (
              <p className="mt-3 text-xs font-semibold text-muted-foreground">
                This dispute was cancelled.
              </p>
            )}
          </motion.section>

          {/* Concern and participants */}
          <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
            <section
              aria-labelledby="concern-heading"
              className="rounded-3xl border border-border bg-card p-6 sm:p-8"
            >
              <h2
                id="concern-heading"
                className="text-sm font-bold uppercase tracking-[.16em] text-primary"
              >
                Customer concern
              </h2>
              <p className="mt-4 whitespace-pre-wrap text-pretty text-lg leading-8">
                {dispute.reason}
              </p>
            </section>

            <section
              aria-labelledby="people-heading"
              className="rounded-3xl border border-border bg-card p-6 sm:p-8"
            >
              <h2
                id="people-heading"
                className="text-sm font-bold uppercase tracking-[.16em] text-primary"
              >
                Participants
              </h2>
              <div className="mt-4 space-y-3">
                <PersonTile
                  role="Customer"
                  person={dispute.serviceRequest?.customer.user}
                />
                <PersonTile
                  role="Technician"
                  person={dispute.serviceRequest?.technician?.user}
                />
              </div>
            </section>
          </div>

          {/* Final decision */}
          {dispute.resolution && (
            <section
              aria-labelledby="decision-heading"
              className="mt-3 rounded-3xl bg-brand-lime p-6 text-brand-ink sm:p-8"
            >
              <h2
                id="decision-heading"
                className="text-sm font-bold uppercase tracking-[.16em] text-brand-ink/65"
              >
                Final decision
              </h2>
              <p className="mt-4 whitespace-pre-wrap text-pretty font-heading text-xl font-medium leading-8 tracking-[-.01em]">
                {dispute.resolution}
              </p>
            </section>
          )}

          {/* Admin action */}
          {!isFinal && (
            <section
              aria-labelledby="action-heading"
              className="mt-3 rounded-3xl bg-brand-ink p-6 text-white sm:p-8"
            >
              <h2
                id="action-heading"
                className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime"
              >
                Admin action
              </h2>

              {dispute.status === "OPEN" && (
                <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-md font-heading text-xl font-medium leading-snug tracking-[-.01em] text-white/80">
                    Start the review to take this case and enter a decision.
                  </p>
                  <Button
                    variant="on-dark"
                    size="lg"
                    className="shrink-0 self-start sm:self-auto"
                    isDisabled={review.isPending}
                    onPress={() => review.mutate()}
                  >
                    {review.isPending && (
                      <Loader2 className="animate-spin" aria-hidden />
                    )}
                    Start review
                  </Button>
                </div>
              )}

              {dispute.status === "UNDER_REVIEW" && (
                <div className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="resolution" className="text-white">
                      Decision and next steps
                    </Label>
                    <Textarea
                      id="resolution"
                      rows={6}
                      value={resolution}
                      onChange={(event) => setResolution(event.target.value)}
                      placeholder="Explain the decision clearly to both participants."
                      className="rounded-2xl border-white/15 bg-white/5 text-white placeholder:text-white/40"
                    />
                    <p
                      className={`text-xs ${
                        resolutionReady ? "text-white/60" : "text-brand-lime"
                      }`}
                    >
                      {resolution.trim().length} characters, minimum 10
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="on-dark"
                      size="lg"
                      isDisabled={resolve.isPending || !resolutionReady}
                      onPress={() => resolve.mutate("RESOLVED")}
                    >
                      {resolve.isPending && (
                        <Loader2 className="animate-spin" aria-hidden />
                      )}
                      Resolve dispute
                    </Button>
                    <Button
                      variant="destructive"
                      size="lg"
                      isDisabled={resolve.isPending || !resolutionReady}
                      onPress={() => resolve.mutate("REJECTED")}
                    >
                      Reject claim
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}