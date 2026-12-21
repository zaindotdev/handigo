"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gavel,
  ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  User,
  Wallet,
} from "lucide-react";

import {
  getServiceRequest,
  updateServiceRequest,
  deleteServiceRequest,
  type ServiceRequest,
} from "@/mutations/service-request";
import { getServiceCategories } from "@/mutations/service-category";
import { acceptBid, listBids, rejectBid } from "@/mutations/bid";
import {
  confirmJobCompletion,
  rejectJobCompletion,
} from "@/mutations/contract";
import { useSocket } from "@/context/socket-context";
import { ErrorState, EmptyState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DisputePanel } from "@/components/disputes/dispute-panel";
import { RateJob } from "@/components/customer/rate-job";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";

const EASE = [0.22, 1, 0.36, 1] as const;

// How many trailing characters of the contract id to show after the "#"
const CONTRACT_CODE_LENGTH = 4;

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Awaiting offers",
  ACCEPTED: "Pro hired",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-brand-lime text-brand-ink",
  ACCEPTED: "bg-brand-ink text-white",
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

const BID_STATUS: Record<string, { label: string; style: string }> = {
  PENDING: { label: "Offer received", style: "bg-brand-lime text-brand-ink" },
  ACCEPTED: { label: "Accepted", style: "bg-primary text-primary-foreground" },
  REJECTED: { label: "Declined", style: "bg-danger-soft text-danger-strong" },
};

// The four stages a job moves through
const STAGES = ["Posted", "Offers", "Hired", "Done"] as const;

function stageIndex(status: string, offers: number): number | null {
  switch (status) {
    case "PENDING":
      return offers > 0 ? 1 : 0;
    case "ACCEPTED":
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

const toDatetimeLocal = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

type Contract = NonNullable<ServiceRequest["contract"]>;

/*
 * The contract terms are stored as one text block, for example:
 *   Fix the electric board
 *   Scope: Should be fixed in 10 days
 *   Agreed price: PKR 200
 * Split it so the card can show the title and the scope separately.
 * The agreed price line is dropped because the card shows the price itself.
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
  onConfirm,
  onReject,
  rejecting,
  errorMessage,
}: {
  contract: Contract;
  requestTitle: string;
  coverImage?: string;
  completedAt: string | null;
  onConfirm: () => void;
  onReject: () => void;
  rejecting: boolean;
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
              <div className="rounded-2xl bg-brand-lime p-5 text-brand-ink">
                <p className="font-heading text-lg font-semibold">
                  The technician marked this job as finished.
                </p>
                <p className="mt-1 text-sm text-brand-ink/75">
                  Confirm only after checking the completed work.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onPress={onConfirm}>Confirm completion</Button>
                  <Button
                    variant="outline"
                    isDisabled={rejecting}
                    onPress={onReject}
                  >
                    {rejecting && <Loader2 className="size-4 animate-spin" />}
                    Work is not finished
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Clock className="size-6 shrink-0 text-brand-lime" aria-hidden />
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
          This job was cancelled.
        </p>
      )}
    </div>
  );
}

const CustomerServiceRequestDetailPage = () => {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [bidActionError, setBidActionError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [serviceCategoryId, setServiceCategoryId] = useState("");
  const [urgencyLevel, setUrgencyLevel] = useState<"LOW" | "MEDIUM" | "HIGH">(
    "MEDIUM",
  );
  const [bidDeadline, setBidDeadline] = useState("");
  const [jobLocation, setJobLocation] = useState<
    { latitude: number; longitude: number } | undefined
  >();

  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const {
    data: result,
    isLoading,
    error,
    refetch: retryRequest,
  } = useQuery({
    queryKey: ["serviceRequest", params.id],
    queryFn: () => getServiceRequest(params.id),
  });

  const {
    data: categoriesResult,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useQuery({
    queryKey: ["serviceCategories"],
    queryFn: () => getServiceCategories(),
  });

  const bidsQueryKey = useMemo(
    () => ["bids", { serviceRequestId: params.id }],
    [params.id],
  );

  const {
    data: bidsResult,
    isLoading: bidsLoading,
    error: bidsError,
    refetch: retryBids,
  } = useQuery({
    queryKey: bidsQueryKey,
    queryFn: () => listBids({ serviceRequestId: params.id }),
  });

  // Realtime updates. Server payloads don't carry the full Bid shape,
  // so refetch instead of patching the cache by hand.
  useEffect(() => {
    if (!socket) return;

    type BidPayload = { bidId?: string; serviceRequestId?: string };

    const invalidateBids = () =>
      void queryClient.invalidateQueries({ queryKey: bidsQueryKey });
    const invalidateRequest = () =>
      void queryClient.invalidateQueries({
        queryKey: ["serviceRequest", params.id],
      });

    // bid.updated, bid.rejected, bid.deleted
    const onBidChanged = (payload: BidPayload) => {
      if (payload.serviceRequestId !== params.id) return;
      invalidateBids();
    };

    // bid.created, bid.accepted
    const onBidChangedWithRequest = (payload: BidPayload) => {
      if (payload.serviceRequestId !== params.id) return;
      invalidateBids();
      invalidateRequest();
    };

    const onJobStatus = (payload: { serviceRequestId?: string }) => {
      if (payload.serviceRequestId === params.id) invalidateRequest();
    };

    socket.on("bid.created", onBidChangedWithRequest);
    socket.on("bid.updated", onBidChanged);
    socket.on("bid.accepted", onBidChangedWithRequest);
    socket.on("bid.rejected", onBidChanged);
    socket.on("bid.deleted", onBidChanged);
    socket.on("job.completion-requested", onJobStatus);
    socket.on("job.completion-rejected", onJobStatus);
    socket.on("job.completed", onJobStatus);

    return () => {
      socket.off("bid.created", onBidChangedWithRequest);
      socket.off("bid.updated", onBidChanged);
      socket.off("bid.accepted", onBidChangedWithRequest);
      socket.off("bid.rejected", onBidChanged);
      socket.off("bid.deleted", onBidChanged);
      socket.off("job.completion-requested", onJobStatus);
      socket.off("job.completion-rejected", onJobStatus);
      socket.off("job.completed", onJobStatus);
    };
  }, [socket, params.id, bidsQueryKey, queryClient]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateServiceRequest(params.id, {
        title,
        description,
        budget: Number(budget),
        serviceCategoryId,
        urgencyLevel,
        bidDeadline: new Date(bidDeadline).toISOString(),
        jobLocation,
      }),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({
          queryKey: ["serviceRequest", params.id],
        });
        setCanEdit(false);
        toast.success("Service request updated.");
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteServiceRequest(params.id),
    onSuccess: (res) => {
      if (res.success) {
        toast.success("Service request deleted.");
        router.push("/c/feed");
      } else {
        setDeleteError(
          res.errors.form?.[0] ?? "Failed to delete service request.",
        );
      }
    },
    onError: () => setDeleteError("Failed to delete service request."),
  });

  const acceptMutation = useMutation({
    mutationFn: (bidId: string) => acceptBid(bidId),
    onSuccess: (res) => {
      if (res.success) {
        setBidActionError(null);
        queryClient.invalidateQueries({ queryKey: bidsQueryKey });
        queryClient.invalidateQueries({
          queryKey: ["serviceRequest", params.id],
        });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
        toast.success("Offer accepted. Your conversation is ready.");
      } else {
        setBidActionError(res.errors.form?.[0] ?? "Failed to accept bid.");
      }
    },
    onError: () => setBidActionError("Failed to accept bid."),
  });

  const rejectMutation = useMutation({
    mutationFn: (bidId: string) => rejectBid(bidId),
    onSuccess: (res) => {
      if (res.success) {
        setBidActionError(null);
        queryClient.invalidateQueries({ queryKey: bidsQueryKey });
        toast.success("Offer rejected.");
      } else {
        setBidActionError(res.errors.form?.[0] ?? "Failed to reject bid.");
      }
    },
    onError: () => setBidActionError("Failed to reject bid."),
  });

  const confirmCompletionMutation = useMutation({
    mutationFn: () => confirmJobCompletion(params.id),
    onSuccess: (completionResult) => {
      if (completionResult.success) {
        setShowCompletionDialog(false);
        void queryClient.invalidateQueries({
          queryKey: ["serviceRequest", params.id],
        });
        toast.success("Job completion confirmed.");
      }
    },
  });

  const rejectCompletionMutation = useMutation({
    mutationFn: () => rejectJobCompletion(params.id),
    onSuccess: (completionResult) => {
      if (completionResult.success) {
        void queryClient.invalidateQueries({
          queryKey: ["serviceRequest", params.id],
        });
        toast.success("Completion request sent back to the technician.");
      }
    },
  });

  const openEdit = () => {
    if (!result?.success) return;
    const req = result.data;
    setTitle(req.title);
    setDescription(req.description);
    setBudget(String(req.budget));
    setServiceCategoryId(req.serviceCategoryId);
    setUrgencyLevel(req.urgencyLevel);
    setBidDeadline(toDatetimeLocal(req.bidDeadline));
    setJobLocation(
      req.jobLocation
        ? {
            latitude: req.jobLocation.coordinates[1],
            longitude: req.jobLocation.coordinates[0],
          }
        : undefined,
    );
    setCanEdit(true);
  };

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
  const isPending = req.status === "PENDING";
  const bids = bidsResult?.success ? bidsResult.data : [];

  // Lowest live offer, only worth flagging when there is something to compare
  const liveBids = bids.filter((bid) => bid.bidStatus !== "REJECTED");
  const lowestBidId =
    liveBids.length > 1
      ? liveBids.reduce((low, bid) =>
          Number(bid.amount) < Number(low.amount) ? bid : low,
        ).id
      : null;

  const completionFailed =
    (confirmCompletionMutation.data && !confirmCompletionMutation.data.success) ||
    (rejectCompletionMutation.data && !rejectCompletionMutation.data.success);

  const completionErrorMessage =
    (confirmCompletionMutation.data && !confirmCompletionMutation.data.success
      ? confirmCompletionMutation.data.errors.form?.[0]
      : undefined) ??
    (rejectCompletionMutation.data && !rejectCompletionMutation.data.success
      ? rejectCompletionMutation.data.errors.form?.[0]
      : undefined) ??
    "Could not update job completion.";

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
              href="/c/requests"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Requests
            </Link>

            <div className="mt-6 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      STATUS_STYLE[req.status] ?? "bg-foreground/5 text-foreground"
                    }`}
                  >
                    {STATUS_LABEL[req.status] ?? req.status}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      URGENCY_STYLE[req.urgencyLevel] ?? "bg-foreground/5"
                    }`}
                  >
                    {URGENCY_LABEL[req.urgencyLevel] ?? req.urgencyLevel}
                  </span>
                </div>

                <h1 className="mt-4 wrap-break-words font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl lg:text-6xl">
                  {req.title}
                </h1>
                <p className="mt-4 max-w-3xl text-pretty text-lg leading-8 text-muted-foreground">
                  {req.description}
                </p>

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
                      Pro #{req.technician.userId.slice(0, 8)}
                    </li>
                  )}
                </ul>
              </div>

              {isPending && (
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onPress={openEdit}
                    aria-label="Edit request"
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon"
                    onPress={() => setShowDeleteDialog(true)}
                    aria-label="Delete request"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              )}
            </div>
          </motion.header>

          {deleteError && (
            <Alert variant="destructive" className="mt-6">
              <AlertCircle className="size-4" />
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          )}

          {/* Progress */}
          <motion.section
            aria-label="Job progress"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="mt-10 rounded-3xl border border-border bg-card p-5 sm:p-6"
          >
            <JobProgress status={req.status} offers={bids.length} />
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
                {bids.length}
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

          {/* Contract */}
          {req.contract && (
            <ContractCard
              contract={req.contract}
              requestTitle={req.title}
              coverImage={req.imageUrls?.[0]}
              completedAt={req.completedAt}
              onConfirm={() => setShowCompletionDialog(true)}
              onReject={() => rejectCompletionMutation.mutate()}
              rejecting={rejectCompletionMutation.isPending}
              errorMessage={completionFailed ? completionErrorMessage : undefined}
            />
          )}

          {/* Rating */}
          {/* Rating */}
{req.status === "COMPLETED" &&
  req.technician &&
  req.technician.userId !== req.customer.userId && (
    <RateJob
      serviceRequestId={req.id}
      technicianUserId={req.technician.userId}
      technicianName={
        req.technician.user
          ? `${req.technician.user.firstName} ${req.technician.user.lastName}`
          : undefined
      }
      jobTitle={req.title}
    />
  )}

          {/* Dispute */}
          <div className="mt-10">
            <DisputePanel
              serviceRequestId={req.id}
              requestStatus={req.status}
              dispute={req.dispute}
            />
          </div>

          {/* Offers */}
          <section aria-labelledby="offers-heading" className="mt-14">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2
                id="offers-heading"
                className="font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl"
              >
                Offers
                <span className="ms-3 text-primary">{bids.length}</span>
              </h2>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span
                  className={`size-2 rounded-full ${
                    socket ? "bg-brand-lime" : "bg-foreground/30"
                  }`}
                  aria-hidden
                />
                {socket ? "Live updates on" : "Live updates unavailable"}
              </span>
            </div>

            {bidActionError && (
              <Alert variant="destructive" className="mt-5">
                <AlertCircle className="size-4" />
                <AlertDescription>{bidActionError}</AlertDescription>
              </Alert>
            )}

            {bidsLoading && (
              <div
                className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
                role="status"
                aria-label="Loading offers"
              >
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-5">
                    <Skeleton className="size-12 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-3">
                      <Skeleton className="h-5 w-1/3 rounded-full" />
                      <Skeleton className="h-4 w-2/3 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(bidsError || bidsResult?.success === false) && (
              <div className="mt-6">
                <ErrorState
                  title="Offers could not load"
                  description="Try again to review the offers for this job."
                  onRetry={() => {
                    void retryBids();
                  }}
                />
              </div>
            )}

            {bidsResult?.success && bids.length === 0 && (
              <div className="mt-6">
                <EmptyState
                  title="No offers yet"
                  description="Professionals can respond until your offer deadline. Review your job details to make the work clear."
                  action={
                    <Button
                      variant="secondary"
                      onPress={() => router.push("/c/requests")}
                    >
                      Your jobs
                    </Button>
                  }
                />
              </div>
            )}

            {bidsResult?.success && bids.length > 0 && (
              <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                {bids.map((bid, index) => {
                  const status = BID_STATUS[bid.bidStatus] ?? BID_STATUS.PENDING;
                  const accepted = bid.bidStatus === "ACCEPTED";
                  const rejected = bid.bidStatus === "REJECTED";
                  const canAct = isPending && bid.bidStatus === "PENDING";
                  const busy = acceptMutation.isPending || rejectMutation.isPending;

                  return (
                    <motion.li
                      key={bid.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.4,
                        ease: EASE,
                        delay: Math.min(index, 8) * 0.04,
                      }}
                      className={`grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10 ${
                        accepted ? "bg-brand-lime/15" : ""
                      } ${rejected ? "opacity-60" : ""}`}
                    >
                      <div className="flex min-w-0 gap-4">
                        <span
                          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                          aria-hidden
                        >
                          {bid.technicianId.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-heading text-lg font-semibold tracking-[-.01em]">
                              Professional {bid.technicianId.slice(0, 8)}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.style}`}
                            >
                              {status.label}
                            </span>
                            {bid.id === lowestBidId && (
                              <span className="rounded-full border border-primary px-2.5 py-0.5 text-xs font-bold text-primary">
                                Lowest offer
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs font-medium text-muted-foreground">
                            Received {formatDate(bid.createdAt)}
                          </p>
                          {bid.message && (
                            <p className="mt-3 max-w-2xl text-pretty leading-7 text-muted-foreground">
                              {bid.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-4 lg:items-end">
                        <p className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
                          <span className="me-1.5 text-xs font-bold text-muted-foreground">
                            PKR
                          </span>
                          {Number(bid.amount).toLocaleString()}
                        </p>
                        {canAct && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              isDisabled={busy}
                              onPress={() => acceptMutation.mutate(bid.id)}
                            >
                              Accept offer
                            </Button>
                            <Button
                              variant="ghost"
                              isDisabled={busy}
                              onPress={() => rejectMutation.mutate(bid.id)}
                            >
                              Decline
                            </Button>
                          </div>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      {/* Delete */}
      <Dialog isOpen={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <div>
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the
              service request.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onPress={() => setShowDeleteDialog(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onPress={() => {
                setDeleteError(null);
                deleteMutation.mutate();
                setShowDeleteDialog(false);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      {/* Confirm completion */}
      <Dialog
        isOpen={showCompletionDialog}
        onOpenChange={setShowCompletionDialog}
      >
        <div>
          <DialogHeader>
            <DialogTitle>Confirm job completion?</DialogTitle>
            <DialogDescription>
              This closes the job and records its completion time. Use “Work is
              not finished” instead if the technician still has work to do.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onPress={() => setShowCompletionDialog(false)}
            >
              Cancel
            </Button>
            <Button
              isDisabled={confirmCompletionMutation.isPending}
              onPress={() => confirmCompletionMutation.mutate()}
            >
              {confirmCompletionMutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              Confirm completion
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      {/* Edit */}
      <Dialog isOpen={canEdit} onOpenChange={setCanEdit}>
        <div className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit request</DialogTitle>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                minLength={5}
                maxLength={150}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                minLength={10}
                maxLength={5000}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="budget">Budget (PKR)</Label>
                <Input
                  id="budget"
                  type="number"
                  min={1}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="urgencyLevel">Urgency</Label>
                <Select
                  selectedKey={urgencyLevel}
                  onSelectionChange={(key) =>
                    setUrgencyLevel(key as typeof urgencyLevel)
                  }
                >
                  <SelectTrigger id="urgencyLevel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem id="LOW">Low</SelectItem>
                    <SelectItem id="MEDIUM">Medium</SelectItem>
                    <SelectItem id="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="serviceCategoryId">Service category</Label>
              <Select
                selectedKey={serviceCategoryId || null}
                onSelectionChange={(key) => setServiceCategoryId(String(key))}
                isDisabled={categoriesLoading || !!categoriesError}
              >
                <SelectTrigger id="serviceCategoryId">
                  <SelectValue>
                    {({ isPlaceholder, defaultChildren }) =>
                      isPlaceholder
                        ? categoriesLoading
                          ? "Loading categories…"
                          : categoriesError
                            ? "Couldn't load categories"
                            : "Select a category"
                        : defaultChildren
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categoriesResult?.success &&
                    categoriesResult.data.map((cat) => (
                      <SelectItem key={cat.id} id={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bidDeadline">Offer deadline</Label>
              <Input
                id="bidDeadline"
                type="datetime-local"
                value={bidDeadline}
                onChange={(e) => setBidDeadline(e.target.value)}
                required
              />
            </div>

            {updateMutation.data && !updateMutation.data.success && (
              <p className="text-sm text-destructive">
                {updateMutation.data.errors.form?.[0] ??
                  "Failed to update request."}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onPress={() => setCanEdit(false)}
              >
                Cancel
              </Button>
              <Button type="submit" isDisabled={updateMutation.isPending}>
                {updateMutation.isPending && (
                  <Loader2 className="me-2 size-4 animate-spin" />
                )}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </div>
      </Dialog>
    </MotionConfig>
  );
};

export default CustomerServiceRequestDetailPage;