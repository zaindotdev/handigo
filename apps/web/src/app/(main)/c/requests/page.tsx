"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowUpRight,
  CalendarClock,
  FolderOpen,
  HandCoins,
  ImageIcon,
  Plus,
  Search,
} from "lucide-react";

import { ErrorState } from "@/components/ui/data-state";
import {
  getServiceRequests,
  type ServiceRequest,
} from "@/mutations/service-request";
import { getServiceCategories } from "@/mutations/service-category";
import { PostJobDialog } from "@/components/customer/post-job-dialog";
import { useSocket } from "@/context/socket-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EASE = [0.22, 1, 0.36, 1] as const;

type Priority = "HIGH" | "MEDIUM" | "LOW";
type RequestFilter =
  | "ALL"
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "EXPIRED"
  | Priority;

const filters: Array<{ key: RequestFilter; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Awaiting offers" },
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "COMPLETED", label: "Completed" },
  { key: "EXPIRED", label: "Expired" },
];

const priorityFilters: Array<{ key: Priority; label: string }> = [
  { key: "HIGH", label: "High priority" },
  { key: "MEDIUM", label: "Medium priority" },
  { key: "LOW", label: "Low priority" },
];

const STATUS_LABEL: Record<ServiceRequest["status"], string> = {
  PENDING: "Awaiting offers",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const STATUS_STYLE: Record<ServiceRequest["status"], string> = {
  PENDING: "bg-brand-lime text-brand-ink",
  IN_PROGRESS: "bg-brand-ink text-white",
  COMPLETED: "bg-primary text-primary-foreground",
  CANCELLED: "bg-danger-soft text-danger-strong",
  EXPIRED: "bg-muted text-muted-foreground",
};

// The four stages a job moves through, shown as a tracker on each row.
const STAGES = ["Posted", "Offers", "Hired", "Done"] as const;

function stageIndex(request: ServiceRequest): number | null {
  switch (request.status) {
    case "PENDING":
      return (request.bids?.length ?? 0) > 0 ? 1 : 0;
    case "IN_PROGRESS":
      return 2;
    case "COMPLETED":
      return 3;
    case "CANCELLED":
    case "EXPIRED":
    default:
      return null;
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
}

function isPriority(filter: RequestFilter): filter is Priority {
  return filter === "HIGH" || filter === "MEDIUM" || filter === "LOW";
}

function matchesFilter(request: ServiceRequest, filter: RequestFilter) {
  if (filter === "ALL") return true;
  if (isPriority(filter)) return request.urgencyLevel === filter;
  return request.status === filter;
}

function StageTracker({ request }: { request: ServiceRequest }) {
  const index = stageIndex(request);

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
          {request.status === "EXPIRED" ? "Expired" : "Cancelled"}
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

function RequestsPage() {
  const [activeFilter, setActiveFilter] = useState<RequestFilter>("ALL");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["customer-service-requests"],
    queryFn: () => getServiceRequests({ limit: 100 }),
  });

  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ["service-categories"],
    queryFn: getServiceCategories,
    retry: false,
  });

  const categories = categoriesData?.success ? categoriesData.data : [];

  useEffect(() => {
    if (!socket) return;
    const refresh = () => {
      void queryClient.invalidateQueries({
        queryKey: ["customer-service-requests"],
      });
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

  const requests = useMemo(
    () => (query.data?.success ? query.data.data.data : []),
    [query.data],
  );

  const term = search.trim().toLowerCase();
  const visibleRequests = requests.filter(
    (request) =>
      matchesFilter(request, activeFilter) &&
      (!term ||
        request.title.toLowerCase().includes(term) ||
        request.description.toLowerCase().includes(term)),
  );

  const counts = useMemo(() => {
    const count = (statuses: ServiceRequest["status"][]) =>
      requests.filter((r) => statuses.includes(r.status)).length;
    return {
      awaiting: count(["PENDING"]),
      active: count(["IN_PROGRESS"]),
      completed: count(["COMPLETED"]),
      cancelled: count(["CANCELLED"]),
      expired: count(["EXPIRED"]),
    };
  }, [requests]);

  const failed = query.isError || query.data?.success === false;
  const loading = query.isLoading;
  const empty = !loading && !failed && requests.length === 0;
  const hasRequests = !loading && !failed && requests.length > 0;

  const summary = [
    {
      label: "Awaiting bids",
      value: counts.awaiting,
      bar: "bg-brand-lime",
      dot: "bg-brand-lime",
    },
    {
      label: "In progress",
      value: counts.active,
      bar: "bg-brand-ink",
      dot: "bg-brand-ink",
    },
    {
      label: "Completed",
      value: counts.completed,
      bar: "bg-primary",
      dot: "bg-primary",
    },
    {
      label: "Cancelled",
      value: counts.cancelled,
      bar: "bg-danger-soft",
      dot: "bg-danger-strong",
    },
    {
      label: "Expired",
      value: counts.expired,
      bar: "bg-foreground/20",
      dot: "bg-foreground/40",
    },
  ];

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
                Customer workspace
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Requests
              </h1>
              {hasRequests && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {requests.length} {requests.length === 1 ? "job" : "jobs"} in
                  total
                </p>
              )}
            </div>

            <Button
              size="lg"
              className="gap-2 rounded-full"
              onPress={() => setDialogOpen(true)}
            >
              <Plus className="size-5" aria-hidden />
              New request
            </Button>
          </motion.header>

          {/* Pipeline summary */}
          {hasRequests && (
            <motion.section
              aria-label="Requests summary"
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
                        width: `${(s.value / requests.length) * 100}%`,
                      }}
                      transition={{ duration: 0.8, ease: EASE, delay: 0.25 }}
                    />
                  ))}
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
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
          {hasRequests && (
            <div className="mt-10 flex flex-col gap-4 border-b border-border lg:flex-row lg:items-end lg:justify-between">
              <div
                role="tablist"
                aria-label="Filter requests"
                className="flex gap-6 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
              >
                {filters.map((filter) => {
                  const active = activeFilter === filter.key;
                  const count = requests.filter((r) =>
                    matchesFilter(r, filter.key),
                  ).length;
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
                        {count}
                      </span>
                      {active && (
                        <motion.span
                          layoutId="requests-tab-underline"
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

              <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center">
                <label className="relative block">
                  <span className="sr-only">Search requests</span>
                  <Search
                    className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search jobs"
                    className="h-11 w-full rounded-full border border-border bg-card ps-10 pe-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:w-56"
                  />
                </label>

                <Select
                  aria-label="Filter requests by priority"
                  value={isPriority(activeFilter) ? activeFilter : "all"}
                  onChange={(value) =>
                    setActiveFilter(
                      value === "all" ? "ALL" : (value as Priority),
                    )
                  }
                >
                  <SelectTrigger className="h-11 w-full rounded-full border border-border px-5 text-sm font-semibold sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Filter by priority</SelectLabel>
                      <SelectItem id="all">All priorities</SelectItem>
                      {priorityFilters.map((priority) => (
                        <SelectItem key={priority.key} id={priority.key}>
                          {priority.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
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
                <FolderOpen className="size-7" strokeWidth={1.75} aria-hidden />
              </span>
              <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-.03em]">
                No requests yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                Post a job and nearby pros can start sending offers.
              </p>
              <Button
                size="lg"
                className="mt-6 gap-2 rounded-full"
                onPress={() => setDialogOpen(true)}
              >
                <Plus className="size-5" aria-hidden />
                Post a job
              </Button>
            </div>
          )}

          {/* Nothing matches */}
          {hasRequests && visibleRequests.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <p className="font-heading text-lg font-semibold">
                  Nothing matches this view.
                </p>
              </div>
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
          {hasRequests && visibleRequests.length > 0 && (
            <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {visibleRequests.map((request, index) => {
                const coverImage = request.imageUrls?.[0];
                const offers = request.bids?.length ?? 0;
                const urgent = request.urgencyLevel === "HIGH";

                return (
                  <motion.li
                    key={request.id}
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
                      href={`/c/requests/${request.id}`}
                      className="group grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 p-4 transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:gap-x-5 sm:p-5 lg:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_auto_auto] lg:gap-x-6"
                    >
                      {/* Thumbnail */}
                      <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-ink sm:size-24">
                        {coverImage ? (
                          <Image
                            src={coverImage}
                            alt={`Photo for ${request.title}`}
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
                              STATUS_STYLE[request.status] ??
                              "bg-foreground/5 text-foreground"
                            }`}
                          >
                            {STATUS_LABEL[request.status] ?? request.status}
                          </span>
                          {urgent && (
                            <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-bold text-danger-strong">
                              Urgent
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 truncate font-heading text-lg font-semibold tracking-[-.01em] sm:text-xl">
                          {request.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                          {request.description}
                        </p>
                        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <HandCoins
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            {offers} {offers === 1 ? "offer" : "offers"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarClock
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            Until {formatDate(request.bidDeadline)}
                          </span>
                        </p>
                      </div>

                      {/* Stage tracker */}
                      <div className="col-span-2 lg:col-span-1">
                        <StageTracker request={request} />
                      </div>

                      {/* Budget */}
                      <div className="col-span-2 flex items-center justify-between gap-4 lg:col-span-1 lg:block lg:text-end">
                        <span className="text-xs font-medium text-muted-foreground lg:hidden">
                          Budget
                        </span>
                        <p className="font-display text-2xl font-extrabold leading-none tracking-[-.03em]">
                          <span className="me-1 text-xs font-bold text-muted-foreground">
                            PKR
                          </span>
                          {Number(request.budget).toLocaleString()}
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

      {/* This page's own post-job dialog, opened by the buttons above */}
      <PostJobDialog
        isOpen={dialogOpen}
        onOpenChange={setDialogOpen}
        initialTitle=""
        categories={categories}
        categoriesLoading={categoriesLoading}
        showTrigger={false}
        onPosted={() => {
          void queryClient.invalidateQueries({
            queryKey: ["customer-service-requests"],
          });
          // Keep the feed in sync too
          void queryClient.invalidateQueries({
            queryKey: ["service-requests"],
          });
        }}
      />
    </MotionConfig>
  );
}

export default RequestsPage;