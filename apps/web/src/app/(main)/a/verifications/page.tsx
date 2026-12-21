"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { ShieldCheck, Sparkles, CalendarClock, Briefcase } from "lucide-react";
import { toast } from "sonner";

import { DocumentViewer } from "@/components/ui/document-viewer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminVerifications,
  reviewAdminVerification,
} from "@/mutations/admin";

const EASE = [0.22, 1, 0.36, 1] as const;

type Status = "PENDING" | "APPROVED" | "REJECTED" | undefined;

const FILTERS: { value: Status; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-brand-lime text-brand-ink",
  APPROVED: "bg-primary-soft text-primary",
  REJECTED: "bg-danger-soft text-danger-strong",
};

const capitalize = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase();

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

export default function AdminVerificationsPage() {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-verifications", status],
    queryFn: () => getAdminVerifications({ status }),
  });

  const review = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "APPROVED" | "REJECTED";
    }) => reviewAdminVerification(id, status, reasons[id]?.trim() || undefined),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Verification decision saved.");
        void queryClient.invalidateQueries({
          queryKey: ["admin-verifications"],
        });
        void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not save the decision.");
      }
    },
    onError: () => toast.error("Could not save the decision."),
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
                Trust and safety
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Verification
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Review identity documents before approving marketplace access.
              </p>
            </div>

            {result && (
              <div className="flex items-center gap-4 rounded-3xl bg-brand-ink px-6 py-4 text-white">
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <ShieldCheck className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-3xl font-extrabold leading-none tracking-[-.03em]">
                    {result.total}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/65">
                    {result.total === 1 ? "submission" : "submissions"}
                  </p>
                </div>
              </div>
            )}
          </motion.header>

          {/* Filters */}
          <div
            role="tablist"
            aria-label="Filter submissions"
            className="mt-10 flex flex-wrap gap-2"
          >
            {FILTERS.map((f) => {
              const active = status === f.value;
              return (
                <button
                  key={f.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(f.value)}
                  className={`relative inline-flex min-h-11 cursor-pointer items-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "text-white"
                      : "border border-border text-foreground/70 hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="verification-filter-pill"
                      className="absolute inset-0 rounded-full bg-brand-ink"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34,
                      }}
                    />
                  )}
                  <span className="relative">{f.label}</span>
                </button>
              );
            })}
          </div>

          {/* Loading */}
          {loading && (
            <div
              className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
              role="status"
              aria-label="Loading verification submissions"
            >
              {[0, 1, 2].map((i) => (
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

          {/* Error */}
          {failed && (
            <div className="mt-6">
              <ErrorState
                title="Verification queue could not load"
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
                    No verification submissions
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Choose another status to review previous decisions.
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
                const user = item.technician.user;
                const initials =
                  `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() ||
                  "?";
                const pending = item.status === "PENDING";
                const reason = reasons[item.id] ?? "";
                const deciding =
                  review.isPending && review.variables?.id === item.id;
                const submitted = formatDate(
                  (item as { createdAt?: string }).createdAt,
                );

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
                    className={`p-4 sm:p-6 ${pending ? "bg-primary-soft/40" : ""}`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                        aria-hidden
                      >
                        {initials}
                      </span>

                      <div className="min-w-0 flex-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            STATUS_STYLE[item.status] ??
                            "bg-foreground/5 text-foreground"
                          }`}
                        >
                          {capitalize(item.status)}
                        </span>
                        <h2 className="mt-2 truncate font-heading text-lg font-semibold tracking-[-.01em] sm:text-xl">
                          {user.firstName} {user.lastName}
                        </h2>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {user.email}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Briefcase
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            {item.technician.experienceYears} years experience
                          </span>
                          {submitted && (
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarClock
                                className="size-3.5 text-primary"
                                aria-hidden
                              />
                              Submitted {submitted}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {item.technician.bio && (
                      <p className="mt-4 line-clamp-3 text-sm leading-6 text-foreground/80 sm:ps-16">
                        {item.technician.bio}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2 sm:ps-16">
                      {item.documentUrls.map((url, docIndex) => (
                        <DocumentViewer
                          key={url}
                          url={url}
                          label={`Review document ${docIndex + 1}`}
                        />
                      ))}
                    </div>

                    {pending && (
                      <div className="mt-5 space-y-3 rounded-3xl border border-border bg-background/70 p-4 sm:ms-16">
                        <label
                          htmlFor={`verification-reason-${item.id}`}
                          className="text-xs font-bold uppercase tracking-[.12em] text-primary"
                        >
                          Review reason
                        </label>
                        <Textarea
                          id={`verification-reason-${item.id}`}
                          value={reason}
                          rows={3}
                          onChange={(event) =>
                            setReasons((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          placeholder="Required when rejecting. Explain what to correct."
                          className="rounded-2xl px-4 py-3"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            className="h-11 px-5"
                            isDisabled={review.isPending}
                            onPress={() =>
                              review.mutate({ id: item.id, status: "APPROVED" })
                            }
                          >
                            {deciding && review.variables?.status === "APPROVED"
                              ? "Approving…"
                              : "Approve"}
                          </Button>
                          <Button
                            variant="destructive"
                            className="h-11 px-5"
                            isDisabled={review.isPending || !reason.trim()}
                            onPress={() =>
                              review.mutate({ id: item.id, status: "REJECTED" })
                            }
                          >
                            {deciding && review.variables?.status === "REJECTED"
                              ? "Rejecting…"
                              : "Reject"}
                          </Button>
                        </div>
                      </div>
                    )}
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