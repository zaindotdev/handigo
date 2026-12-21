"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarClock,
  ImageIcon,
  Plus,
  Send,
  Sparkles,
} from "lucide-react";

import { GetMeQuery } from "@/mutations/auth";
import { getServiceRequests } from "@/mutations/service-request";
import { getServiceCategories } from "@/mutations/service-category";
import {
  getUnreadNotificationCount,
  notificationKeys,
} from "@/mutations/notifications";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/data-state";
import { PostJobDialog } from "@/components/customer/post-job-dialog";
import { useSocket } from "@/context/socket-context";

const EASE = [0.22, 1, 0.36, 1] as const;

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

const FILTERS = [
  { key: "all", label: "All", statuses: null },
  { key: "open", label: "Awaiting offers", statuses: ["PENDING"] },
  {
    key: "active",
    label: "In progress",
    statuses: ["ACCEPTED", "IN_PROGRESS"],
  },
  {
    key: "closed",
    label: "Closed",
    statuses: ["COMPLETED", "CANCELLED", "EXPIRED"],
  },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];
type TileKey = "review" | "offers" | "open" | "active";

function formatShortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
}

const WORDS_DELAY = 0.15;

// Customer routes live under /c (same as /c/requests and /c/addresses).
// Change this if your customer notifications page is somewhere else.
const NOTIFICATIONS_HREF = "/notifications";

const CustomerFeedPage = () => {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialTitle, setInitialTitle] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  useEffect(() => {
    const requestedJob = new URLSearchParams(window.location.search).get("job");
    if (!requestedJob) return;

    const timer = window.setTimeout(() => {
      setInitialTitle(requestedJob);
      setDialogOpen(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
    retry: false,
  });

  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ["service-categories"],
    queryFn: getServiceCategories,
    retry: false,
  });

  const {
    data: requestsData,
    isLoading: requestsLoading,
    isError: requestsError,
    refetch: retryRequests,
  } = useQuery({
    queryKey: ["service-requests"],
    queryFn: () => getServiceRequests({ limit: 20 }),
    retry: false,
  });

  // Unread notifications. Shares its key with the rest of the app, so
  // marking notifications as read anywhere updates this badge too.
  const { data: unreadData } = useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: getUnreadNotificationCount,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const unreadCount = unreadData?.success ? unreadData.data.count : 0;

  useEffect(() => {
    if (!socket) return;

    const refreshRequests = () => {
      void queryClient.invalidateQueries({ queryKey: ["service-requests"] });
    };
    // Job changes create notifications on the server, so refresh the badge too
    const refreshUnreadCount = () => {
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount,
      });
    };

    const events = [
      "job.completion-requested",
      "job.completion-rejected",
      "job.completed",
    ];

    events.forEach((event) => {
      socket.on(event, refreshRequests);
      socket.on(event, refreshUnreadCount);
    });

    return () => {
      events.forEach((event) => {
        socket.off(event, refreshRequests);
        socket.off(event, refreshUnreadCount);
      });
    };
  }, [queryClient, socket]);

  const categories = categoriesData?.success ? categoriesData.data : [];

  const requests = useMemo(
    () => (requestsData?.success ? requestsData.data.data : []),
    [requestsData],
  );
  const firstName = meData?.success ? meData.data.firstName : null;

  const stats = useMemo(() => {
    const count = (s: string[]) =>
      requests.filter((r) => s.includes(r.status)).length;
    const needsReview = requests.filter(
      (r) => r.contract?.status === "COMPLETION_REQUESTED",
    );
    return {
      open: count(["PENDING"]),
      offers: requests.reduce((sum, r) => sum + (r.bids?.length ?? 0), 0),
      active: count(["ACCEPTED", "IN_PROGRESS"]),
      review: needsReview.length,
      firstReviewId: needsReview[0]?.id ?? null,
    };
  }, [requests]);

  const activeFilter = FILTERS.find((f) => f.key === filter)!;
  const visible = activeFilter.statuses
    ? requests.filter((r) =>
        (activeFilter.statuses as readonly string[]).includes(r.status),
      )
    : requests;

  const failed = requestsError || requestsData?.success === false;
  const empty = !requestsLoading && !failed && requests.length === 0;
  const hasRequests = !requestsLoading && !failed && requests.length > 0;

  // The tile that needs the user's attention most becomes the big one.
  const priority: TileKey =
    stats.review > 0
      ? "review"
      : stats.offers > 0
        ? "offers"
        : stats.open > 0
          ? "open"
          : stats.active > 0
            ? "active"
            : "open";

  const tiles: {
    key: TileKey;
    label: string;
    value: number;
    caption: string;
    heroClass: string;
    heroValue: string;
    filterTo: FilterKey;
  }[] = [
    {
      key: "review",
      label: "Needs your review",
      value: stats.review,
      caption: "Completed work is waiting for your approval.",
      heroClass: "bg-primary text-primary-foreground",
      heroValue: "text-white",
      filterTo: "active",
    },
    {
      key: "offers",
      label: "Offers received",
      value: stats.offers,
      caption: "Compare them and hire the right pro.",
      heroClass: "bg-brand-lime text-brand-ink",
      heroValue: "text-brand-ink",
      filterTo: "open",
    },
    {
      key: "open",
      label: "Awaiting offers",
      value: stats.open,
      caption: "Your jobs are live. Offers will show up here.",
      heroClass: "bg-brand-ink text-white",
      heroValue: "text-brand-lime",
      filterTo: "open",
    },
    {
      key: "active",
      label: "In progress",
      value: stats.active,
      caption: "Pros are working on these jobs.",
      heroClass: "bg-brand-ink text-white",
      heroValue: "text-brand-lime",
      filterTo: "active",
    },
  ];

  const heroTile = tiles.find((t) => t.key === priority)!;
  const smallTiles = tiles.filter((t) => t.key !== priority);

  const heroClassName = `group relative flex min-h-60 flex-col justify-between overflow-hidden rounded-3xl p-6 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-8 lg:min-h-0 ${heroTile.heroClass}`;

  const heroContent = (
    <>
      <div className="flex items-start justify-between gap-4">
        <span className="text-base font-semibold sm:text-lg">
          {heroTile.label}
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
          <ArrowUpRight className="size-5" aria-hidden />
        </span>
      </div>
      <div>
        <span
          className={`block font-display text-[clamp(6rem,15vw,11rem)] font-extrabold leading-[.8] tracking-[-.05em] ${heroTile.heroValue}`}
        >
          {heroTile.value}
        </span>
        <p className="mt-5 max-w-xs text-pretty text-sm font-medium leading-6 opacity-80 sm:text-base">
          {heroTile.caption}
        </p>
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full overflow-hidden bg-brand-paper pb-20">
        <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Hero */}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Your dashboard
              </p>
              {meLoading ? (
                <Skeleton className="mt-4 h-16 w-80 rounded-3xl" />
              ) : (
                <motion.h1
                  className="mt-3 flex flex-wrap gap-x-[.25em] font-display text-[clamp(3rem,8vw,7rem)] font-extrabold leading-[.92] tracking-[-.04em]"
                  initial="hidden"
                  animate="visible"
                >
                  {[
                    { text: "Hi,", color: "text-brand-ink" },
                    { text: `${firstName ?? "there"}.`, color: "text-primary" },
                  ].map((word, index) => (
                    <span
                      key={word.text}
                      className="inline-block overflow-hidden pb-[.08em]"
                    >
                      <motion.span
                        className={`inline-block ${word.color}`}
                        variants={{
                          hidden: { y: "110%", opacity: 0 },
                          visible: {
                            y: "0%",
                            opacity: 1,
                            transition: {
                              duration: 0.9,
                              ease: EASE,
                              delay: index * WORDS_DELAY,
                            },
                          },
                        }}
                      >
                        {word.text}
                      </motion.span>
                    </span>
                  ))}
                </motion.h1>
              )}
            </div>

            {/* Actions: notifications and post a job */}
            <div className="flex w-full min-w-0 items-center gap-3 lg:w-auto">
              <Link
                href={NOTIFICATIONS_HREF}
                aria-label={
                  unreadCount > 0
                    ? `Notifications, ${unreadCount} unread`
                    : "Notifications, all read"
                }
                className="relative flex size-12 shrink-0 items-center justify-center rounded-full border border-primary bg-brand-paper/50 text-brand-ink transition-colors duration-300 hover:bg-brand-paper/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-16"
              >
                <Bell className="size-6 sm:size-8" aria-hidden />

                {unreadCount > 0 && (
                  <motion.span
                    key={unreadCount}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22 }}
                    aria-hidden
                    className="absolute -inset-e-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-brand-paper bg-destructive px-1.5 text-xs font-bold leading-none tabular-nums text-white"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </motion.span>
                )}
              </Link>

              {/* The trigger fills the leftover width on mobile and sizes
                  to its content on large screens. */}
              <div className="min-w-0 flex-1 lg:flex-none [&_button]:w-full lg:[&_button]:w-auto">
                <PostJobDialog
                  key={initialTitle}
                  isOpen={dialogOpen}
                  onOpenChange={setDialogOpen}
                  initialTitle={initialTitle}
                  categories={categories}
                  categoriesLoading={categoriesLoading}
                  showTrigger={!empty}
                  onPosted={() => {
                    void queryClient.invalidateQueries({
                      queryKey: ["service-requests"],
                    });
                  }}
                />
              </div>
            </div>
          </div>

          {/* Stats: one big priority tile + three small ones */}
          {hasRequests && (
            <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <motion.div
                key={heroTile.key}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE, delay: 0.2 }}
                className="col-span-2 lg:row-span-2"
              >
                {heroTile.key === "review" && stats.firstReviewId ? (
                  <Link
                    href={`/c/requests/${stats.firstReviewId}`}
                    className={`${heroClassName} h-full`}
                  >
                    {heroContent}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFilter(heroTile.filterTo)}
                    className={`${heroClassName} h-full w-full cursor-pointer`}
                  >
                    {heroContent}
                  </button>
                )}
              </motion.div>

              {smallTiles.map((tile, index) => (
                <motion.div
                  key={tile.key}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    ease: EASE,
                    delay: 0.3 + index * 0.08,
                  }}
                  className={`flex min-h-32 flex-col justify-between rounded-3xl border border-border bg-background/60 p-5 text-brand-ink sm:min-h-36 ${
                    index === 2 ? "col-span-2" : ""
                  }`}
                >
                  <span className="text-sm font-medium text-muted-foreground">
                    {tile.label}
                  </span>
                  <span className="font-display text-5xl font-extrabold leading-none tracking-[-.04em] text-primary sm:text-6xl">
                    {tile.value}
                  </span>
                </motion.div>
              ))}
            </div>
          )}

          {/* Filters */}
          {hasRequests && (
            <div
              role="tablist"
              aria-label="Filter jobs"
              className="mt-10 flex flex-wrap gap-2"
            >
              {FILTERS.map((f) => {
                const active = filter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(f.key)}
                    className={`relative inline-flex min-h-11 cursor-pointer items-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "text-white"
                        : "border border-border text-foreground/70 hover:text-foreground"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="feed-filter-pill"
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
          )}

          {/* Loading */}
          {requestsLoading && (
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-96 rounded-3xl" />
              ))}
            </div>
          )}

          {/* Error */}
          {failed && (
            <div className="mt-10">
              <ErrorState
                title="Your jobs could not load"
                description="Try again to see your job records."
                onRetry={() => {
                  void retryRequests();
                }}
              />
            </div>
          )}

          {/* Empty */}
          {empty && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
              className="mt-10 rounded-3xl bg-brand-ink p-6 text-white sm:p-12"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                <Sparkles className="size-7" strokeWidth={1.75} aria-hidden />
              </span>
              <h2 className="mt-6 max-w-xl text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-6xl">
                Post your <span className="text-brand-lime">first job.</span>
              </h2>
              <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
                Offers from verified pros near you, in minutes.
              </p>
              <Button
                variant="on-dark"
                size="lg"
                className="mt-8 gap-2 rounded-full"
                onPress={() => setDialogOpen(true)}
              >
                <Plus className="size-5" aria-hidden />
                Post a job
              </Button>
            </motion.div>
          )}

          {/* Filter empty */}
          {hasRequests && visible.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-background/60 p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-heading text-lg font-semibold text-brand-ink">
                Nothing here yet.
              </p>
              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => setFilter("all")}
              >
                Show all jobs
              </Button>
            </div>
          )}

          {/* Requests */}
          {hasRequests && visible.length > 0 && (
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {visible.map((request, index) => {
                const category = categories.find(
                  (item) => item.id === request.serviceCategoryId,
                );
                const needsReview =
                  request.contract?.status === "COMPLETION_REQUESTED";
                const offers = request.bids?.length ?? 0;
                const high = request.urgencyLevel?.toUpperCase() === "HIGH";
                const coverImage = request.imageUrls?.[0];

                return (
                  <motion.li
                    key={request.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.45,
                      ease: EASE,
                      delay: (index % 3) * 0.07,
                    }}
                  >
                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 24,
                      }}
                      className="h-full"
                    >
                      <Link
                        href={`/c/requests/${request.id}`}
                        className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-background transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {/* Cover */}
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-brand-ink">
                          {coverImage ? (
                            <Image
                              src={coverImage}
                              alt={`Photo for ${request.title}`}
                              fill
                              unoptimized
                              sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                              className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                            />
                          ) : (
                            <div
                              className="flex size-full items-center justify-center text-white/25"
                              aria-hidden
                            >
                              <ImageIcon
                                className="size-10"
                                strokeWidth={1.4}
                              />
                            </div>
                          )}

                          {coverImage && (
                            <div className="absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-black/15" />
                          )}

                          {/* Image overlays */}
                          <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-3 py-1.5 text-[11px] font-bold shadow-sm backdrop-blur-sm ${
                                  STATUS_STYLE[request.status] ??
                                  "bg-card text-foreground"
                                }`}
                              >
                                {STATUS_LABEL[request.status] ?? request.status}
                              </span>

                              {high && (
                                <span className="rounded-full bg-danger-soft px-3 py-1.5 text-[11px] font-bold text-danger-strong shadow-sm">
                                  Urgent
                                </span>
                              )}
                            </div>

                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink shadow-sm transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
                              <ArrowUpRight className="size-4.5" aria-hidden />
                            </span>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="flex flex-1 flex-col gap-4 p-5">
                          {/* Category and title */}
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              {category && (
                                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                                  {category.name}
                                </span>
                              )}

                              {request.id && (
                                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground self-end">
                                  #{request.id.slice(0, 6).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <h3 className="mt-1.5 line-clamp-2 font-heading text-xl font-semibold leading-snug tracking-tight text-brand-ink transition-colors group-hover:text-primary">
                              {request.title}
                            </h3>
                          </div>

                          {/* Price */}
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xs font-semibold text-muted-foreground">
                              PKR
                            </span>
                            <span className="font-display text-3xl font-extrabold leading-none tracking-tight text-brand-ink">
                              {Number(request.budget).toLocaleString()}
                            </span>
                          </div>

                          {/* Metadata */}
                          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                              <Send
                                className="size-3.5 text-primary"
                                aria-hidden
                              />
                              {offers} {offers === 1 ? "offer" : "offers"}
                            </span>

                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                              <CalendarClock
                                className="size-3.5 text-primary"
                                aria-hidden
                              />
                              {formatShortDate(request.bidDeadline)}
                            </span>
                          </div>

                          {/* Review CTA */}
                          {needsReview && (
                            <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-ink px-3.5 py-3 text-white transition-colors group-hover:bg-brand-ink/90">
                              <span className="text-xs font-semibold">
                                Review completed work
                              </span>

                              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                                <ArrowRight className="size-3.5" aria-hidden />
                              </span>
                            </div>
                          )}
                        </div>
                      </Link>
                    </motion.div>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </MotionConfig>
  );
};

export default CustomerFeedPage;