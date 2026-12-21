"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gavel,
  Hourglass,
  ImageIcon,
  Loader2,
  MapPin,
  User,
  Wallet,
} from "lucide-react";

import {
  getServiceRequest,
  type ServiceRequest,
} from "@/mutations/service-request";
import { requestJobCompletion } from "@/mutations/contract";
import { BidPanel } from "@/components/service-requests/bidding-panel";
import { DisputePanel } from "@/components/disputes/dispute-panel";
import { useSocket } from "@/context/socket-context";
import { ErrorState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const EASE = [0.22, 1, 0.36, 1] as const;

// How many trailing characters of the contract id to show after the "#"
const CONTRACT_CODE_LENGTH = 4;

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Awaiting offers",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-brand-lime text-brand-ink",
  IN_PROGRESS: "bg-brand-ink text-white",
  COMPLETED: "bg-primary text-primary-foreground",
  CANCELLED: "bg-danger-soft text-danger-strong",
  EXPIRED: "bg-muted text-muted-foreground",
};

const URGENCY_LABEL: Record<string, string> = {
  LOW: "Low urgency",
  MEDIUM: "Medium urgency",
  HIGH: "Urgent",
};

const URGENCY_STYLE: Record<string, string> = {
  LOW: "bg-foreground/5 text-foreground/70",
  MEDIUM: "bg-foreground/5 text-foreground/70",
  HIGH: "bg-danger-soft text-danger-strong",
};

// The four stages a job moves through
const STAGES = ["Posted", "Offers", "Hired", "Done"] as const;

function stageIndex(status: string, offers: number): number | null {
  switch (status) {
    case "PENDING":
      return offers > 0 ? 1 : 0;
    case "IN_PROGRESS":
      return 2;
    case "COMPLETED":
      return 3;
    default:
      return null;
  }
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });

// "16 Nov 2026 · 1:46 PM"
const formatCompact = (iso: string) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${date} · ${time}`;
};

type Contract = NonNullable<ServiceRequest["contract"]>;

/*
 * The contract terms are stored as one text block, for example:
 *   Fix the electric board
 *   Scope: Should be fixed in 10 days
 *   Agreed price: PKR 200
 * Split it so the card can show the title and the scope separately.
 */
function parseTerms(terms: string, fallbackTitle: string) {
  const lines = terms
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  let scope = "";
  const rest: string[] = [];

  for (const line of lines) {
    if (/^agreed price\s*:/i.test(line)) continue;
    const scopeMatch = line.match(/^scope\s*:\s*(.*)$/i);
    if (scopeMatch) {
      scope = scopeMatch[1];
      continue;
    }
    rest.push(line);
  }

  const [first, ...others] = rest;
  return {
    title: first ?? fallbackTitle,
    scope: scope || others.join(" "),
  };
}

function contractCode(id: string) {
  return `#${id.slice(-CONTRACT_CODE_LENGTH).toUpperCase()}`;
}

function formatContractStatus(status: string) {
  if (status === "COMPLETION_REQUESTED") return "Awaiting review";
  const text = status.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function ContractCard({
  contract,
  requestTitle,
  coverImage,
  completedAt,
  canRequestCompletion,
  requesting,
  onRequestCompletion,
  errorMessage,
}: {
  contract: Contract;
  requestTitle: string;
  coverImage?: string;
  completedAt: string | null;
  canRequestCompletion: boolean;
  requesting: boolean;
  onRequestCompletion: () => void;
  errorMessage?: string;
}) {
  const { title, scope } = parseTerms(contract.terms ?? "", requestTitle);
  const completed = contract.status === "COMPLETED";
  const awaitingReview = contract.status === "COMPLETION_REQUESTED";

  const pillStyle = completed
    ? "bg-brand-lime/15 text-brand-lime"
    : awaitingReview
      ? "bg-brand-lime text-brand-ink"
      : "bg-white/10 text-white";

  return (
    <motion.section
      aria-labelledby="contract-heading"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="mt-10 grid overflow-hidden rounded-3xl bg-brand-ink text-white md:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]"
    >
      {/* Photo */}
      <div className="relative aspect-16/10 w-full bg-white/5 md:aspect-auto md:min-h-80">
        {coverImage ? (
          <Image
            src={coverImage}
            alt={`Photo for ${requestTitle}`}
            fill
            unoptimized
            sizes="(min-width: 768px) 40vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div
            className="flex size-full items-center justify-center text-white/25"
            aria-hidden
          >
            <ImageIcon className="size-12" strokeWidth={1.5} />
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-col p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="contract-heading"
            className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime"
          >
            Contract {contractCode(contract.id)}
          </h2>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${pillStyle}`}
          >
            {formatContractStatus(contract.status)}
          </span>
        </div>

        <h3 className="mt-4 text-balance font-display text-3xl font-extrabold leading-[1.05] tracking-[-.03em] sm:text-4xl">
          {title}
        </h3>

        {contract.agreedAmount != null && (
          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-white/60">
              Agreed price
            </p>
            <p className="mt-1 font-display text-4xl font-extrabold leading-none tracking-[-.03em]">
              <span className="me-2 text-base font-bold text-white/60">
                PKR
              </span>
              {Number(contract.agreedAmount).toLocaleString()}
            </p>
          </div>
        )}

        {scope && (
          <div className="mt-6 border-t border-white/10 pt-6">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-white/60">
              Work scope
            </p>
            <p className="mt-2 text-pretty leading-7 text-white/85">{scope}</p>
          </div>
        )}

        {/* Status footer */}
        <div className="mt-auto pt-6">
          <div className="border-t border-white/10 pt-6">
            {completed ? (
              <div className="flex items-center gap-3">
                <CheckCircle2
                  className="size-6 shrink-0 text-brand-lime"
                  aria-hidden
                />
                <div>
                  <p className="font-heading text-lg font-semibold leading-tight">
                    Work completed
                  </p>
                  {completedAt && (
                    <p className="mt-0.5 text-sm text-white/60">
                      {formatCompact(completedAt)}
                    </p>
                  )}
                </div>
              </div>
            ) : awaitingReview ? (
              <div className="flex items-center gap-3">
                <Hourglass
                  className="size-6 shrink-0 text-brand-lime"
                  aria-hidden
                />
                <div>
                  <p className="font-heading text-lg font-semibold leading-tight">
                    Waiting for the customer
                  </p>
                  <p className="mt-0.5 text-sm text-white/60">
                    They need to confirm the work is complete.
                  </p>
                </div>
              </div>
            ) : canRequestCompletion ? (
              <div className="rounded-2xl bg-brand-lime p-5 text-brand-ink">
                <p className="font-heading text-lg font-semibold">
                  Finished the job?
                </p>
                <p className="mt-1 text-sm text-brand-ink/75">
                  Mark it as finished and the customer will be asked to confirm.
                </p>
                <Button
                  className="mt-4"
                  isDisabled={requesting}
                  onPress={onRequestCompletion}
                >
                  {requesting && <Loader2 className="size-4 animate-spin" />}
                  Mark work finished
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Clock
                  className="size-6 shrink-0 text-brand-lime"
                  aria-hidden
                />
                <p className="font-heading text-lg font-semibold leading-tight">
                  {formatContractStatus(contract.status)}
                </p>
              </div>
            )}
          </div>

          {errorMessage && (
            <Alert variant="destructive" className="mt-5">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </motion.section>
  );
}

function JobProgress({ status, offers }: { status: string; offers: number }) {
  const index = stageIndex(status, offers);

  return (
    <div>
      <ol className="grid grid-cols-4 gap-2" aria-label="Job progress">
        {STAGES.map((stage, i) => {
          const done = index !== null && i < index;
          const current = index !== null && i === index;
          return (
            <li key={stage} aria-current={current ? "step" : undefined}>
              <span
                className={`block h-2 rounded-full transition-colors ${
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
                {stage}
              </span>
            </li>
          );
        })}
      </ol>
      {index === null && (
        <p className="mt-3 text-xs font-semibold text-danger-strong">
          This job is no longer open.
        </p>
      )}
    </div>
  );
}

const ServiceRequestDetailPage = () => {
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const params = useParams<{ id: string }>();

  const {
    data: result,
    isLoading,
    error,
    refetch: retryRequest,
  } = useQuery({
    queryKey: ["serviceRequest", params.id],
    queryFn: () => getServiceRequest(params.id),
  });

  const completionMutation = useMutation({
    mutationFn: () => requestJobCompletion(params.id),
    onSuccess: (completionResult) => {
      if (completionResult.success) {
        toast.success("Completion confirmation sent to the customer.");
      } else {
        toast.error(
          completionResult.errors.form?.[0] ??
            "Could not request completion confirmation.",
        );
      }
    },
    // A 409 means the job moved on, so always reload the latest state
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ["serviceRequest", params.id],
      });
    },
  });
  // Realtime updates for the job itself. The offer panel listens for the
  // bid events on its own, so only job level events are needed here.
  useEffect(() => {
    if (!socket || !params.id) return;

    const refetchRequest = (payload: { serviceRequestId?: string }) => {
      if (payload?.serviceRequestId !== params.id) return;
      void queryClient.invalidateQueries({
        queryKey: ["serviceRequest", params.id],
      });
    };

    socket.on("job.completion-rejected", refetchRequest);
    socket.on("job.completed", refetchRequest);

    return () => {
      socket.off("job.completion-rejected", refetchRequest);
      socket.off("job.completed", refetchRequest);
    };
  }, [socket, params.id, queryClient]);

  if (isLoading) {
    return (
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div
          className="mx-auto w-full max-w-6xl space-y-5 px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8"
          role="status"
          aria-label="Loading job"
        >
          <Skeleton className="h-10 w-28 rounded-full" />
          <Skeleton className="h-16 w-3/4 rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-3xl" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (error || !result?.success)
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="This job could not load"
          description="Try again to see the job details and its record."
          onRetry={() => {
            void retryRequest();
          }}
        />
      </main>
    );

  const req = result.data;
  const images = req.imageUrls ?? [];

  const completionErrorMessage =
    completionMutation.data && !completionMutation.data.success
      ? (completionMutation.data.errors.form?.[0] ??
        "Could not request completion.")
      : undefined;

  const chipClass =
    "inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-muted-foreground";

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
              href="/t/service-requests"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
              My jobs
            </Link>

            <div className="mt-6 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    STATUS_STYLE[req.status] ??
                    "bg-foreground/5 text-foreground"
                  }`}
                >
                  {STATUS_LABEL[req.status] ?? req.status.replaceAll("_", " ")}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    URGENCY_STYLE[req.urgencyLevel] ?? "bg-foreground/5"
                  }`}
                >
                  {URGENCY_LABEL[req.urgencyLevel] ?? req.urgencyLevel}
                </span>
              </div>

              <h1 className="mt-4 wrap-break-word font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                {req.title}
              </h1>
              {req.description !== req.title && (
                <p className="mt-4 max-w-3xl text-pretty text-lg leading-8 text-muted-foreground">
                  {req.description}
                </p>
              )}

              <ul className="mt-5 flex flex-wrap gap-2">
                {req.jobLocation && (
                  <li className={chipClass}>
                    <MapPin className="size-3.5 text-primary" aria-hidden />
                    {req.jobLocation.coordinates[1].toFixed(4)},{" "}
                    {req.jobLocation.coordinates[0].toFixed(4)}
                  </li>
                )}
                <li className={chipClass}>
                  <User className="size-3.5 text-primary" aria-hidden />
                  Posted by customer #{req.customer.userId.slice(0, 8)}
                </li>
                {req.technician && (
                  <li className={chipClass}>
                    <User className="size-3.5 text-primary" aria-hidden />
                    Assigned pro #{req.technician.userId.slice(0, 8)}
                  </li>
                )}
              </ul>
            </div>
          </motion.header>

          {/* Progress */}
          <motion.section
            aria-label="Job progress"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="mt-10 rounded-3xl border border-border bg-card p-5 sm:p-6"
          >
            <JobProgress status={req.status} offers={req.bids?.length ?? 0} />
          </motion.section>

          {/* Facts */}
          <motion.dl
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
            className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <div className="col-span-2 flex flex-col justify-between gap-6 rounded-3xl bg-brand-lime p-5 text-brand-ink sm:p-6 lg:col-span-1">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-brand-ink/65">
                <Wallet className="size-4" aria-hidden />
                Budget
              </dt>
              <dd className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
                <span className="me-1.5 text-sm font-bold text-brand-ink/65">
                  PKR
                </span>
                {Number(req.budget).toLocaleString()}
              </dd>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-3xl bg-brand-ink p-5 text-white sm:p-6">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-white/65">
                <Gavel className="size-4 text-brand-lime" aria-hidden />
                Offers
              </dt>
              <dd className="font-display text-4xl font-extrabold leading-none tracking-[-.03em]">
                {req.bids?.length ?? 0}
              </dd>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-3xl border border-border bg-card p-5 sm:p-6">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                <Clock className="size-4 text-primary" aria-hidden />
                Posted
              </dt>
              <dd className="font-heading text-lg font-semibold leading-snug">
                {formatDate(req.requestedAt)}
              </dd>
            </div>

            <div className="col-span-2 flex flex-col justify-between gap-6 rounded-3xl border border-border bg-card p-5 sm:p-6 lg:col-span-1">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                <CalendarClock className="size-4 text-primary" aria-hidden />
                Offers close
              </dt>
              <dd className="font-heading text-lg font-semibold leading-snug">
                {formatDate(req.bidDeadline)}
              </dd>
            </div>
          </motion.dl>

          {/* Photos from the customer, shown while there is no contract card */}
          {images.length > 0 && !req.contract && (
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.slice(0, 8).map((url, i) => (
                <li
                  key={url}
                  className="relative aspect-4/3 overflow-hidden rounded-3xl bg-brand-ink"
                >
                  <Image
                    src={url}
                    alt={`Photo ${i + 1} for ${req.title}`}
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                    className="object-cover"
                  />
                </li>
              ))}
            </ul>
          )}

          {/* Contract */}
          {req.contract && (
            <ContractCard
              contract={req.contract}
              requestTitle={req.title}
              coverImage={images[0]}
              completedAt={req.completedAt}
              canRequestCompletion={
                req.status === "IN_PROGRESS" && req.contract.status === "ACTIVE"
              }
              requesting={completionMutation.isPending}
              onRequestCompletion={() => completionMutation.mutate()}
              errorMessage={completionErrorMessage}
            />
          )}

          {/* Your offer: the panel handles every state */}
          <section aria-labelledby="offer-heading" className="mt-14">
            <h2
              id="offer-heading"
              className="font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl"
            >
              Your offer
            </h2>
            <div className="mt-6">
              <BidPanel
                serviceRequestId={req.id}
                requestStatus={req.status}
                bidDeadline={req.bidDeadline}
              />
            </div>
          </section>

          {/* Dispute */}
          <div className="mt-14">
            <DisputePanel
              serviceRequestId={req.id}
              requestStatus={req.status}
              dispute={req.dispute}
            />
          </div>
        </div>
      </main>
    </MotionConfig>
  );
};

export default ServiceRequestDetailPage;
