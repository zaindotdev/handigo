"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { ArrowUpRight, CalendarClock, Gavel, Sparkles } from "lucide-react";

import { ErrorState } from "@/components/ui/data-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminDisputes } from "@/mutations/admin";
import type { DisputeStatus } from "@/mutations/dispute";

const EASE = [0.22, 1, 0.36, 1] as const;

const filters: Array<{ label: string; value?: DisputeStatus }> = [
  { label: "All" },
  { label: "Open", value: "OPEN" },
  { label: "Under review", value: "UNDER_REVIEW" },
  { label: "Resolved", value: "RESOLVED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const STATUS_STYLE: Record<string, string> = {
  OPEN: "bg-danger-soft text-danger-strong",
  UNDER_REVIEW: "bg-brand-lime text-brand-ink",
  RESOLVED: "bg-primary text-primary-foreground",
  REJECTED: "bg-brand-ink text-white",
  CANCELLED: "bg-muted text-muted-foreground",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminDisputesPage() {
  const [status, setStatus] = useState<DisputeStatus | undefined>();

  const query = useQuery({
    queryKey: ["admin-disputes", status],
    queryFn: () => getAdminDisputes({ status }),
  });

  const result = query.data?.success ? query.data.data : null;
  const items = result?.items ?? [];

  const loading = query.isLoading;
  const failed = query.isError || query.data?.success === false;
  const empty = !loading && !failed && items.length === 0;
  const hasItems = !loading && !failed && items.length > 0;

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
                Case management
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Disputes
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Review job concerns and record a clear final decision.
              </p>
            </div>

            {result && (
              <div className="flex items-center gap-4 rounded-3xl bg-brand-ink px-6 py-4 text-white">
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <Gavel className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-3xl font-extrabold leading-none tracking-[-.03em]">
                    {result.total}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/65">
                    {result.total === 1 ? "case" : "cases"}
                  </p>
                </div>
              </div>
            )}
          </motion.header>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Filter disputes by status"
            className="mt-10 flex gap-6 overflow-x-auto border-b border-border scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {filters.map((filter) => {
              const active = status === filter.value;
              return (
                <button
                  key={filter.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(filter.value)}
                  className={`relative flex min-h-11 shrink-0 cursor-pointer items-center pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {filter.label}
                  {active && (
                    <motion.span
                      layoutId="disputes-tab-underline"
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

          {/* Loading */}
          {loading && (
            <div
              className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
              role="status"
              aria-label="Loading disputes"
            >
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-5">
                  <Skeleton className="size-12 shrink-0 rounded-full" />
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
            <div className="mt-6">
              <ErrorState
                title="Disputes could not load"
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </div>
          )}

          {/* Empty */}
          {empty && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <Sparkles className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-heading text-lg font-semibold">
                    No disputes in this view
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Choose another status to see other cases.
                  </p>
                </div>
              </div>
              {status && (
                <Button
                  variant="outline"
                  className="h-11 px-5"
                  onPress={() => setStatus(undefined)}
                >
                  Show all
                </Button>
              )}
            </div>
          )}

          {/* List */}
          {hasItems && (
            <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {items.map((item, index) => {
                const isOpen = item.status === "OPEN";

                return (
                  <motion.li
                    key={item.id}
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
                      href={`/a/disputes/${item.id}`}
                      className="group flex items-center gap-4 p-4 transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:gap-5 sm:p-5"
                    >
                      <span
                        className={`flex size-12 shrink-0 items-center justify-center rounded-full ${
                          isOpen
                            ? "bg-danger-soft text-danger-strong"
                            : "bg-foreground/5 text-foreground/60"
                        }`}
                        aria-hidden
                      >
                        <Gavel className="size-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              STATUS_STYLE[item.status] ??
                              "bg-foreground/5 text-foreground"
                            }`}
                          >
                            {item.status.replaceAll("_", " ")}
                          </span>
                        </div>
                        <h2 className="mt-2 truncate font-heading text-lg font-semibold tracking-[-.01em] sm:text-xl">
                          {item.serviceRequest?.title ?? "Job dispute"}
                        </h2>
                        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                          {item.reason}
                        </p>
                        <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <CalendarClock
                            className="size-3.5 text-primary"
                            aria-hidden
                          />
                          Opened {formatDate(item.createdAt)}
                        </p>
                      </div>

                      <span
                        className="hidden size-10 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-all duration-300 group-hover:rotate-45 group-hover:border-brand-lime group-hover:bg-brand-lime group-hover:text-brand-ink motion-reduce:transition-none sm:flex"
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