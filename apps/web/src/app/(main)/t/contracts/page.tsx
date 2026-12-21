"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowLeft,
  Banknote,
  CalendarClock,
  Clock,
  FileText,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { getContractsForTechnician, type Contract } from "@/mutations/contract";

import { ErrorState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocket } from "@/context/socket-context";

const EASE = [0.22, 1, 0.36, 1] as const;

const toAmount = (value: unknown): number => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const amountOf = (contract: Contract): number =>
  toAmount(contract.agreedAmount ?? contract.serviceRequest?.budget ?? 0);

const formatPKR = (value: number): string =>
  value.toLocaleString("en-PK", {
    maximumFractionDigits: 0,
  });

const formatDate = (iso: string | null): string =>
  iso
    ? new Date(iso).toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date unavailable";

const ContractsPage = () => {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  // Fetch technician contracts
  const {
    data: contracts = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["technician-contracts"],

    queryFn: async () => {
      const response = await getContractsForTechnician();

      if (!response.success) {
        throw new Error("Failed to fetch technician contracts");
      }

      return response.data;
    },

    retry: false,
  });

  // Refresh contract and earnings data when a job is completed
  useEffect(() => {
    if (!socket) return;

    const refresh = () => {
      void queryClient.invalidateQueries({
        queryKey: ["technician-contracts"],
      });

      void queryClient.invalidateQueries({
        queryKey: ["technician-earnings"],
      });
    };

    socket.on("job.completed", refresh);

    return () => {
      socket.off("job.completed", refresh);
    };
  }, [socket, queryClient]);

  // Calculate earnings and job statistics
  const stats = useMemo(() => {
    const completed = contracts
      .filter((contract) => contract.status === "COMPLETED")
      .sort((a, b) => {
        const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;

        const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;

        return dateB - dateA;
      });

    const open = contracts.filter(
      (contract) => contract.status !== "COMPLETED",
    );

    const earned = completed.reduce(
      (total, contract) => total + amountOf(contract),
      0,
    );

    const pending = open.reduce(
      (total, contract) => total + amountOf(contract),
      0,
    );

    const now = new Date();

    const thisMonth = completed
      .filter((contract) => {
        if (!contract.completedAt) return false;

        const date = new Date(contract.completedAt);

        return (
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear()
        );
      })
      .reduce((total, contract) => total + amountOf(contract), 0);

    return {
      completed,
      open,
      earned,
      pending,
      thisMonth,
      completedCount: completed.length,
      pendingCount: open.length,
      average: completed.length > 0 ? earned / completed.length : 0,
      totalContracts: contracts.length,
    };
  }, [contracts]);

  const hasContracts = contracts.length > 0;

  const summaryStats = [
    {
      label: "This month",
      value: `PKR ${formatPKR(stats.thisMonth)}`,
      icon: CalendarClock,
    },
    {
      label: "Average per job",
      value: `PKR ${formatPKR(Math.round(stats.average))}`,
      icon: TrendingUp,
    },
    {
      label: "Pending",
      value: `PKR ${formatPKR(stats.pending)}`,
      icon: Clock,
      hint:
        stats.pendingCount > 0
          ? `${stats.pendingCount} open ${
              stats.pendingCount === 1 ? "contract" : "contracts"
            }`
          : "No open contracts",
    },
    {
      label: "Completed",
      value: String(stats.completedCount),
      icon: FileText,
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full overflow-x-clip bg-brand-paper pb-24">
        <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <Link
            href="/t/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to dashboard
          </Link>

          <div className="mt-6 flex flex-col gap-3">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-primary sm:text-sm">
              Professional workspace
            </p>

            <h1 className="font-display text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-[.92] tracking-[-.04em] text-brand-ink">
              Earnings.
            </h1>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="mt-8 space-y-4">
              <Skeleton className="h-64 rounded-3xl" />
              <Skeleton className="h-36 rounded-3xl" />
              <Skeleton className="h-24 rounded-3xl" />
            </div>
          )}

          {/* Error State */}
          {isError && !isLoading && (
            <div className="mt-8">
              <ErrorState
                title="Your earnings could not load"
                description="Something went wrong while fetching your contracts. Please try again."
                onRetry={() => {
                  void refetch();
                }}
              />
            </div>
          )}

          {/* Main Content */}
          {!isLoading && !isError && (
            <>
              {/* Earnings Summary */}
              {hasContracts && (
                <motion.section
                  aria-label="Earnings summary"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.5,
                    ease: EASE,
                    delay: 0.1,
                  }}
                  className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-border bg-border lg:grid-cols-6"
                >
                  {/* Total Earnings */}
                  <div className="col-span-2 bg-card p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                        <Wallet className="size-5" aria-hidden />
                      </span>

                      <span className="text-sm font-semibold text-muted-foreground">
                        Total earnings
                      </span>
                    </div>

                    <p className="mt-5 break-all font-display text-4xl font-extrabold leading-none tracking-[-.04em] text-brand-ink sm:text-6xl">
                      <span className="me-2 text-lg font-bold text-muted-foreground sm:text-2xl">
                        PKR
                      </span>
                      {formatPKR(stats.earned)}
                    </p>
                  </div>

                  {/* Other Statistics */}
                  {summaryStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="flex flex-col justify-between gap-6 bg-card p-5"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                        <stat.icon
                          className="size-4 text-primary"
                          aria-hidden
                        />
                        {stat.label}
                      </span>

                      <div>
                        <p className="wrap-break-words font-display text-xl font-extrabold leading-tight tracking-[-.03em] text-brand-ink sm:text-2xl">
                          {stat.value}
                        </p>

                        {stat.hint && (
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            {stat.hint}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </motion.section>
              )}

              {/* Job Statistics */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    ease: EASE,
                    delay: 0.2,
                  }}
                  className="flex min-h-32 flex-col justify-between rounded-3xl bg-brand-ink p-5 text-white sm:min-h-36 sm:p-6"
                >
                  <span className="text-sm font-medium text-white/70">
                    Total contracts
                  </span>

                  <span className="font-display text-4xl font-extrabold leading-none tracking-[-.04em] sm:text-5xl">
                    {stats.totalContracts}
                  </span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    ease: EASE,
                    delay: 0.3,
                  }}
                  className="flex min-h-32 flex-col justify-between rounded-3xl bg-brand-lime p-5 text-brand-ink sm:min-h-36 sm:p-6"
                >
                  <span className="text-sm font-medium opacity-70">
                    Open Contracts
                  </span>

                  <span className="font-display text-4xl font-extrabold leading-none tracking-[-.04em] sm:text-5xl">
                    {stats.pendingCount}
                  </span>
                </motion.div>
              </div>

              {/* Completed Jobs History */}
              <section className="mt-14">
                <p className="text-xs font-bold uppercase tracking-[.16em] text-primary sm:text-sm">
                  History
                </p>

                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-.04em] sm:text-5xl">
                  Completed jobs
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  A record of your completed work and earnings.
                </p>

                {/* Empty State */}
                {stats.completed.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.6,
                      ease: EASE,
                    }}
                    className="mt-6 rounded-3xl bg-brand-ink p-6 text-white sm:p-12"
                  >
                    <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <Clock
                        className="size-7"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                    </span>

                    <h3 className="mt-6 max-w-xl text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-6xl">
                      No earnings <span className="text-brand-lime">yet.</span>
                    </h3>

                    <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
                      Once a customer confirms a job as complete, it will appear
                      here along with your earnings.
                    </p>
                  </motion.div>
                )}

                {/* Completed Jobs List */}
                {stats.completed.length > 0 && (
                  <ul className="mt-6 space-y-3">
                    {stats.completed.map((contract, index) => (
                      <motion.li
                        key={contract.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.45,
                          ease: EASE,
                          delay: Math.min(index, 8) * 0.05,
                        }}
                      >
                        <Link
                          href={`/t/service-requests/${contract.serviceRequestId}`}
                          className="group flex items-center justify-between gap-4 rounded-3xl border border-border bg-background p-5 transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
                        >
                          {/* Job Information */}
                          <div className="min-w-0">
                            <h3 className="line-clamp-1 font-heading text-lg font-semibold tracking-[-.02em] text-brand-ink transition-colors group-hover:text-primary sm:text-xl">
                              {contract.serviceRequest?.title ?? "Service job"}
                            </h3>

                            <p className="mt-1 text-sm text-muted-foreground">
                              Completed {formatDate(contract.completedAt)}
                              <span className="ms-2 text-[10px] font-bold uppercase tracking-[0.14em]">
                                #
                                {contract.serviceRequestId
                                  .slice(0, 6)
                                  .toUpperCase()}
                              </span>
                            </p>
                          </div>

                          {/* Job Earnings */}
                          <div className="flex shrink-0 items-center gap-3">
                            <Banknote
                              className="hidden size-5 text-primary sm:block"
                              aria-hidden
                            />

                            <p className="whitespace-nowrap font-display text-xl font-extrabold leading-none tracking-[-.03em] text-brand-ink sm:text-3xl">
                              <span className="me-1.5 text-xs font-bold text-muted-foreground">
                                PKR
                              </span>
                              {formatPKR(amountOf(contract))}
                            </p>
                          </div>
                        </Link>
                      </motion.li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </MotionConfig>
  );
};

export default ContractsPage;
