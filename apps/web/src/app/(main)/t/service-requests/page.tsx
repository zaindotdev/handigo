"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowUpRight,
  Banknote,
  Briefcase,
  CalendarClock,
  ImageIcon,
  Search,
} from "lucide-react";

import { ErrorState } from "@/components/ui/data-state";
import {
  getServiceRequests,
  type ServiceRequest,
} from "@/mutations/service-request";
import { useSocket } from "@/context/socket-context";
import { Button, LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const EASE = [0.22, 1, 0.36, 1] as const;

type JobFilter =
  "ALL" | "ACTIVE" | "AWAITING_CONFIRMATION" | "COMPLETED" | "CANCELLED";

const FILTERS: Array<{ key: JobFilter; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "ACTIVE", label: "Active" },
  { key: "AWAITING_CONFIRMATION", label: "Awaiting confirmation" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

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

// The four stages a job moves through for the professional
const STAGES = ["Hired", "Working", "Review", "Done"] as const;

function isCompletedJob(job: ServiceRequest) {
  return job.status === "COMPLETED" || job.contract?.status === "COMPLETED";
}

function isAwaitingConfirmationJob(job: ServiceRequest) {
  return job.contract?.status === "COMPLETION_REQUESTED";
}

function isActiveJob(job: ServiceRequest) {
  return job.status === "IN_PROGRESS";
}

function isCancelledJob(job: ServiceRequest) {
  return job.status === "CANCELLED";
}

function matchesFilter(job: ServiceRequest, filter: JobFilter) {
  switch (filter) {
    case "COMPLETED":
      return isCompletedJob(job);
    case "AWAITING_CONFIRMATION":
      return isAwaitingConfirmationJob(job);
    case "ACTIVE":
      return isActiveJob(job);
    case "CANCELLED":
      return isCancelledJob(job);
    default:
      return true;
  }
}

function stageIndex(job: ServiceRequest): number | null {
  if (isCompletedJob(job)) return 3;
  if (job.status === "IN_PROGRESS") return 2;
  if (isAwaitingConfirmationJob(job)) return 1;
  if (job.status === "PENDING") return 0;
  return null;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
}

function StageTracker({ job }: { job: ServiceRequest }) {
  const index = stageIndex(job);

  if (index === null) {
    return (
      <div>
        <div className="flex gap-1" aria-hidden>
          {STAGES.map((stage) => (
            <span
              key={stage}
              className="h-1.5 flex-1 rounded-full bg-foreground/10"
            />
          ))}
        </div>
        <p className="mt-2 text-xs font-semibold text-muted-foreground">
          {isCancelledJob(job) ? "Cancelled" : "Not started"}
        </p>
      </div>
    );
  }

  const finished = index === STAGES.length - 1;

  return (
    <div>
      <div
        className="flex gap-1"
        role="img"
        aria-label={`Stage ${index + 1} of ${STAGES.length}: ${STAGES[index]}`}
      >
        {STAGES.map((stage, i) => (
          <span
            key={stage}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i < index || finished
                ? "bg-primary"
                : i === index
                  ? "bg-brand-lime"
                  : "bg-foreground/10"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-semibold text-foreground/70">
        {index + 1}/{STAGES.length} · {STAGES[index]}
      </p>
    </div>
  );
}

export default function ServiceRequestsPage() {
  const [activeFilter, setActiveFilter] = useState<JobFilter>("ALL");
  const [search, setSearch] = useState("");
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["technician-jobs"],
    queryFn: () => getServiceRequests({ limit: 50 }),
  });

  useEffect(() => {
    if (!socket) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["technician-jobs"] });
    };
    socket.on("bid.accepted", refresh);
    socket.on("job.completion-requested", refresh);
    socket.on("job.completion-rejected", refresh);
    socket.on("job.completed", refresh);
    return () => {
      socket.off("bid.accepted", refresh);
      socket.off("job.completion-requested", refresh);
      socket.off("job.completion-rejected", refresh);
      socket.off("job.completed", refresh);
    };
  }, [queryClient, socket]);

  const jobs = useMemo(
    () => (query.data?.success ? query.data.data.data : []),
    [query.data],
  );

  const term = search.trim().toLowerCase();
  const visibleJobs = jobs.filter(
    (job) =>
      matchesFilter(job, activeFilter) &&
      (!term ||
        job.title.toLowerCase().includes(term) ||
        job.description.toLowerCase().includes(term)),
  );

  const counts = useMemo(
    () => ({
      ALL: jobs.length,
      ACTIVE: jobs.filter(isActiveJob).length,
      AWAITING_CONFIRMATION: jobs.filter(isAwaitingConfirmationJob).length,
      COMPLETED: jobs.filter(isCompletedJob).length,
      CANCELLED: jobs.filter(isCancelledJob).length,
    }),
    [jobs],
  );

  const failed = query.isError || query.data?.success === false;
  const loading = query.isLoading;
  const empty = !loading && !failed && jobs.length === 0;
  const hasJobs = !loading && !failed && jobs.length > 0;

  const summary = [
    {
      label: "Active",
      value: counts.ACTIVE,
      bar: "bg-brand-ink",
      dot: "bg-brand-ink",
    },
    {
      label: "Awaiting confirmation",
      value: counts.AWAITING_CONFIRMATION,
      bar: "bg-brand-lime",
      dot: "bg-brand-lime",
    },
    {
      label: "Completed",
      value: counts.COMPLETED,
      bar: "bg-primary",
      dot: "bg-primary",
    },
    {
      label: "Cancelled",
      value: counts.CANCELLED,
      bar: "bg-danger-soft",
      dot: "bg-danger-strong",
    },
  ];
  const summaryTotal = summary.reduce((sum, item) => sum + item.value, 0);

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Professional workspace
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                My jobs
              </h1>
              {hasJobs && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {jobs.length} {jobs.length === 1 ? "job" : "jobs"} in total
                </p>
              )}
            </div>
          </motion.header>

          {/* Pipeline summary */}
          {hasJobs && summaryTotal > 0 && (
            <motion.section
              aria-label="Jobs summary"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
              className="mt-8 rounded-3xl border border-border bg-card p-5 sm:p-6"
            >
              <div
                className="flex h-3 w-full gap-1 overflow-hidden rounded-full"
                role="img"
                aria-label={summary
                  .filter((s) => s.value > 0)
                  .map((s) => `${s.value} ${s.label.toLowerCase()}`)
                  .join(", ")}
              >
                {summary
                  .filter((s) => s.value > 0)
                  .map((s) => (
                    <motion.span
                      key={s.label}
                      className={`h-full rounded-full ${s.bar}`}
                      initial={{ width: 0 }}
                      animate={{
                        width: `${(s.value / summaryTotal) * 100}%`,
                      }}
                      transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
                    />
                  ))}
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                {summary.map((s) => (
                  <div key={s.label}>
                    <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <span
                        className={`size-2.5 rounded-full ${s.dot}`}
                        aria-hidden
                      />
                      {s.label}
                    </dt>
                    <dd className="mt-1 font-display text-3xl font-extrabold leading-none tracking-[-.03em]">
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </motion.section>
          )}

          {/* Toolbar */}
          {hasJobs && (
            <div className="mt-10 flex flex-col gap-4 border-b border-border lg:flex-row lg:items-end lg:justify-between">
              <div
                role="tablist"
                aria-label="Filter jobs"
                className="flex gap-6 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
              >
                {FILTERS.map((filter) => {
                  const active = activeFilter === filter.key;
                  return (
                    <button
                      key={filter.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveFilter(filter.key)}
                      className={`relative flex min-h-11 shrink-0 cursor-pointer items-center gap-2 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {filter.label}
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          active
                            ? "bg-brand-ink text-white"
                            : "bg-foreground/5 text-foreground/60"
                        }`}
                      >
                        {counts[filter.key]}
                      </span>
                      {active && (
                        <motion.span
                          layoutId="jobs-tab-underline"
                          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pb-3">
                <label className="relative block">
                  <span className="sr-only">Search jobs</span>
                  <Search
                    className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search jobs"
                    className="h-11 w-full rounded-full border border-border bg-card ps-10 pe-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:w-64"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div
              className="mt-10 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
              role="status"
              aria-label="Loading your jobs"
            >
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-5">
                  <Skeleton className="size-20 shrink-0 rounded-2xl" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-1/2 rounded-full" />
                    <Skeleton className="h-4 w-3/4 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {failed && (
            <div className="mt-10">
              <ErrorState
                title="Your jobs could not load"
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </div>
          )}

          {/* Empty */}
          {empty && (
            <div className="mt-10 rounded-3xl border border-dashed border-border bg-card p-10 text-center sm:p-16">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                <Briefcase className="size-7" strokeWidth={1.75} aria-hidden />
              </span>
              <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-.03em]">
                No jobs yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                Jobs you win show up here, from hired to completed.
              </p>
              <LinkButton
                href="/t/dashboard"
                size="lg"
                className="mt-6 rounded-full"
              >
                Browse available jobs
              </LinkButton>
            </div>
          )}

          {/* Nothing matches */}
          {hasJobs && visibleJobs.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-heading text-lg font-semibold">
                Nothing matches this view.
              </p>
              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => {
                  setActiveFilter("ALL");
                  setSearch("");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}

          {/* List */}
          {hasJobs && visibleJobs.length > 0 && (
            <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {visibleJobs.map((job, index) => {
                const coverImage = job.imageUrls?.[0];
                const awaiting = isAwaitingConfirmationJob(job);
                const agreed = job.contract?.agreedAmount;
                const amount = agreed != null ? agreed : job.budget;

                return (
                  <motion.li
                    key={job.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      ease: EASE,
                      delay: Math.min(index, 8) * 0.04,
                    }}
                  >
                    <Link
                      href={`/t/service-requests/${job.id}`}
                      className="group grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 p-4 transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:gap-x-5 sm:p-5 lg:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_auto_auto] lg:gap-x-6"
                    >
                      {/* Thumbnail */}
                      <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-ink sm:size-24">
                        {coverImage ? (
                          <Image
                            src={coverImage}
                            alt={`Photo for ${job.title}`}
                            fill
                            unoptimized
                            sizes="96px"
                            className="object-cover transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none"
                          />
                        ) : (
                          <div
                            className="flex size-full items-center justify-center text-white/30"
                            aria-hidden
                          >
                            <ImageIcon className="size-7" strokeWidth={1.5} />
                          </div>
                        )}
                      </div>

                      {/* Title, description and meta */}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              STATUS_STYLE[job.status] ??
                              "bg-foreground/5 text-foreground"
                            }`}
                          >
                            {STATUS_LABEL[job.status] ??
                              job.status.replaceAll("_", " ")}
                          </span>
                          {awaiting && (
                            <span className="rounded-full bg-brand-lime px-2.5 py-0.5 text-xs font-bold text-brand-ink">
                              Awaiting confirmation
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2 truncate font-heading text-lg font-semibold tracking-[-.01em] sm:text-xl">
                          {job.title}
                        </h2>
                        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                          {job.description}
                        </p>
                        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Banknote
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            {agreed != null ? "Agreed price" : "Budget"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarClock
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            Posted {formatDate(job.requestedAt)}
                          </span>
                        </p>
                      </div>

                      {/* Stage tracker */}
                      <div className="col-span-2 lg:col-span-1">
                        <StageTracker job={job} />
                      </div>

                      {/* Amount */}
                      <div className="col-span-2 flex items-center justify-between gap-4 lg:col-span-1 lg:block lg:text-end">
                        <span className="text-xs font-medium text-muted-foreground lg:hidden">
                          {agreed != null ? "Agreed price" : "Budget"}
                        </span>
                        <p className="font-display text-2xl font-extrabold leading-none tracking-[-.03em]">
                          <span className="me-1 text-xs font-bold text-muted-foreground">
                            PKR
                          </span>
                          {Number(amount).toLocaleString("en-PK")}
                        </p>
                      </div>

                      {/* Arrow */}
                      <span
                        className="hidden size-10 items-center justify-center rounded-full border border-border text-foreground transition-all duration-300 group-hover:rotate-45 group-hover:border-brand-lime group-hover:bg-brand-lime group-hover:text-brand-ink motion-reduce:transition-none lg:flex"
                        aria-hidden
                      >
                        <ArrowUpRight className="size-5" />
                      </span>
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}
