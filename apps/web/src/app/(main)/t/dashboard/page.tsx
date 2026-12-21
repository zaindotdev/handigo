"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Banknote,
  Bell,
  LocateFixed,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { GetMeQuery } from "@/mutations/auth";
import {
  getTechnicianProfile,
  updateTechnicianProfile,
} from "@/mutations/technician";
import { getNearbyServiceRequests } from "@/mutations/service-request";
import { getTechnicianEarnings } from "@/mutations/contract";
import {
  getUnreadNotificationCount,
  notificationKeys,
} from "@/mutations/notifications";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/data-state";
import { UrgencyBadge } from "@/components/ui/marketplace";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSocket } from "@/context/socket-context";
import { useGeolocation } from "@/hooks/use-geolocation";

const EASE = [0.22, 1, 0.36, 1] as const;
const WORDS_DELAY = 0.15;

// Adjust to wherever your notifications screen lives
const NOTIFICATIONS_HREF = "/notifications";

const MotionLink = motion.create(Link);

const VERIFICATION_LABEL: Record<string, string> = {
  PENDING: "Verification pending review",
  REJECTED: "Verification was rejected",
};

const tileBase =
  "flex min-h-32 flex-col justify-between rounded-3xl p-5 sm:min-h-36";

const TechnicianDashboard = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { coords, error: locationError } = useGeolocation();
  const { socket } = useSocket();

  // Current user
  const {
    data: meData,
    isLoading: meLoading,
    isError: meError,
  } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
    retry: false,
  });

  // Technician profile
  const {
    data: profileData,
    isLoading: profileLoading,
    isError: profileError,
  } = useQuery({
    queryKey: ["technician-profile"],
    queryFn: getTechnicianProfile,
    retry: false,
  });

  const profile = profileData?.success ? profileData.data : null;

  // Earnings: the agreed price of every completed job. Falls back to the
  // budget when a job has no contract amount.
  const {
    data: earningsData,
    isLoading: earningsLoading,
    isError: earningsError,
  } = useQuery({
    queryKey: ["technician-earnings"],
    queryFn: getTechnicianEarnings,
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

  // Nearby service requests. REST is the source of truth, and socket events
  // only tell us to refresh it.
  const {
    data: nearbyData,
    isLoading: nearbyLoading,
    isFetching: nearbyFetching,
    isError: nearbyError,
    refetch: refetchNearbyRequests,
  } = useQuery({
    queryKey: [
      "nearby-service-requests",
      coords?.lat,
      coords?.lng,
      profile?.serviceRadiusInKm,
    ],
    queryFn: () =>
      getNearbyServiceRequests({
        latitude: coords!.lat,
        longitude: coords!.lng,
        radiusKm: profile!.serviceRadiusInKm,
      }),
    // Needs the technician location and profile first
    enabled: Boolean(coords && profile),
    staleTime: 30_000,
    retry: false,
  });

  // Availability
  const { mutate: toggleAvailability, isPending: togglingAvailability } =
    useMutation({
      mutationFn: (availabilityStatus: boolean) =>
        updateTechnicianProfile({ availabilityStatus }),
      onSuccess: (result, availabilityStatus) => {
        if (!result.success) {
          toast.error(
            result.errors.form?.[0] ?? "Could not update your availability.",
          );
          return;
        }
        void queryClient.invalidateQueries({
          queryKey: ["technician-profile"],
        });
        // The backend only returns relevant requests to an available pro
        void queryClient.invalidateQueries({
          queryKey: ["nearby-service-requests"],
        });
        toast.success(
          availabilityStatus
            ? "You are now available for new jobs."
            : "Availability paused.",
        );
      },
    });

  // Realtime: the socket event is only a nudge, so refetch through REST
  useEffect(() => {
    if (!socket) return;

    const refreshNearbyRequests = () => {
      void queryClient.invalidateQueries({
        queryKey: ["nearby-service-requests"],
      });
    };

    // Bid and job changes create notifications on the server, and a completed
    // job changes earnings, so refresh both when they happen
    const refreshUnreadCount = () => {
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount,
      });
    };
    const refreshEarnings = () => {
      void queryClient.invalidateQueries({
        queryKey: ["technician-earnings"],
      });
    };

    const requestEvents = [
      "service-request.created",
      "service-request.updated",
      "service-request.deleted",
    ];
    const notificationEvents = [
      "bid.accepted",
      "bid.rejected",
      "bid.deleted",
      "job.completion-rejected",
      "job.completed",
    ];

    requestEvents.forEach((event) => socket.on(event, refreshNearbyRequests));
    notificationEvents.forEach((event) => socket.on(event, refreshUnreadCount));
    socket.on("job.completed", refreshEarnings);

    return () => {
      requestEvents.forEach((event) =>
        socket.off(event, refreshNearbyRequests),
      );
      notificationEvents.forEach((event) =>
        socket.off(event, refreshUnreadCount),
      );
      socket.off("job.completed", refreshEarnings);
    };
  }, [socket, queryClient]);

  // Derived data
  const requests = nearbyData?.success ? nearbyData.data : [];
  const firstName = meData?.success ? meData.data.firstName : null;
  const verificationStatus = profile?.verification?.status ?? null;
  const needsVerification =
    !profileLoading && verificationStatus && verificationStatus !== "APPROVED";

  const waitingForLocation = !coords && !locationError;
  const listLoading =
    waitingForLocation || (coords && profile && nearbyLoading);
  const listReady =
    Boolean(coords && profile) && !nearbyLoading && !nearbyError;
  const available = Boolean(profile?.availabilityStatus);

  // Earnings number. The font size shrinks with the number of characters, and
  // is measured against the tile's own width (cqw), so a long amount never
  // wraps or overflows on a narrow screen.
  const earningsText = (earningsData?.totalEarnings ?? 0).toLocaleString(
    "en-PK",
  );
  const earningsFontSize = `clamp(2.5rem, ${100 / Math.max(earningsText.length, 3)}cqw, 7rem)`;
  const completedCount = earningsData?.totalJobs ?? 0;

  const greeting = meError
    ? [{ text: "Dashboard.", color: "text-primary" }]
    : [
        { text: "Ready,", color: "text-brand-ink" },
        { text: `${firstName ?? "Pro"}?`, color: "text-primary" },
      ];

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full overflow-x-clip bg-brand-paper pb-24">
        <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <div className="flex flex-col gap-3">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-primary sm:text-sm">
              Professional workspace
            </p>
            <div className="flex items-center justify-between gap-4">
              {meLoading ? (
                <Skeleton className="h-14 w-64 rounded-3xl sm:h-16 sm:w-80" />
              ) : (
                <motion.h1
                  className="flex min-w-0 flex-wrap gap-x-[.25em] font-display text-[clamp(2.5rem,7vw,6rem)] font-extrabold leading-[.92] tracking-[-.04em]"
                  initial="hidden"
                  animate="visible"
                >
                  {greeting.map((word, index) => (
                    <span
                      key={word.text}
                      className="inline-block max-w-full overflow-hidden pb-[.08em]"
                    >
                      <motion.span
                        className={`inline-block max-w-full break-words ${word.color}`}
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

              {/* Notifications */}
              <Link
                href={NOTIFICATIONS_HREF}
                aria-label={
                  unreadCount > 0
                    ? `Notifications, ${unreadCount} unread`
                    : "Notifications"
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
            </div>
          </div>

          {/* Notices */}
          <div className="mt-8 space-y-3 empty:hidden">
            {profileError && (
              <Alert variant="destructive" className="rounded-3xl">
                <AlertDescription>
                  We couldn&apos;t load your technician profile. Refresh the
                  page and try again.
                </AlertDescription>
              </Alert>
            )}

            {needsVerification && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="flex flex-col gap-4 rounded-3xl border border-brand-lime bg-brand-lime/15 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
              >
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                    <ShieldCheck className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-heading text-lg font-semibold">
                      {VERIFICATION_LABEL[verificationStatus] ??
                        "Your verification is not approved"}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      You can&apos;t bid on service requests until you&apos;re
                      verified.
                    </p>
                  </div>
                </div>
                {verificationStatus === "REJECTED" && (
                  <Button
                    variant="outline"
                    className="w-full shrink-0 rounded-full sm:w-auto"
                    onPress={() => router.push("/t/profile")}
                  >
                    Resubmit documents
                  </Button>
                )}
              </motion.div>
            )}

            {locationError && (
              <div className="flex items-center gap-4 rounded-3xl border border-border bg-background p-5 sm:p-6">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink text-white">
                  <LocateFixed className="size-5" aria-hidden />
                </span>
                <p className="text-sm font-medium leading-6">{locationError}</p>
              </div>
            )}
          </div>

          {/*
            Stats: one big earnings tile and a 2x2 block of small tiles.
            Mobile: the big tile on top, the four small tiles in two columns.
            md and up: the big tile spans the left two columns and both rows,
            the four small tiles fill the right side with no gaps.
          */}
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <MotionLink
              href="/t/earnings"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE, delay: 0.2 }}
              className="group @container relative col-span-2 flex min-h-56 flex-col justify-between gap-8 overflow-hidden rounded-3xl bg-brand-ink p-5 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-8 md:row-span-2"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="text-base font-semibold sm:text-lg">
                  Total earnings
                </span>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
                  <ArrowUpRight className="size-5" aria-hidden />
                </span>
              </div>

              <div className="min-w-0">
                {earningsLoading ? (
                  <Skeleton className="h-20 w-48 rounded-3xl bg-white/10" />
                ) : (
                  <p className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="text-lg font-bold text-white/60 sm:text-2xl">
                      PKR
                    </span>
                    <span
                      style={{ fontSize: earningsFontSize }}
                      className="font-display font-extrabold leading-[.85] tracking-[-.05em] tabular-nums text-brand-lime"
                    >
                      {earningsText}
                    </span>
                  </p>
                )}
                <p className="mt-4 max-w-xs text-pretty text-sm font-medium leading-6 text-white/75 sm:text-base">
                  {earningsError
                    ? "Your earnings could not load."
                    : completedCount > 0
                      ? `From ${completedCount} completed ${
                          completedCount === 1 ? "job" : "jobs"
                        }.`
                      : "Earnings from completed jobs show up here."}
                </p>
              </div>
            </MotionLink>

            {/* Small tiles */}
            {[
              {
                label: "Nearby jobs",
                value: requests.length,
                loading: Boolean(coords && profile && nearbyLoading),
                href: "#nearby",
              },
              {
                label: "Experience",
                value: `${profile?.experienceYears ?? 0} yrs`,
                loading: profileLoading,
              },
              {
                label: "Service radius",
                value: `${profile?.serviceRadiusInKm ?? 0} km`,
                loading: profileLoading,
              },
            ].map((tile, index) => {
              const content = (
                <>
                  <span className="text-sm font-medium text-muted-foreground">
                    {tile.label}
                  </span>
                  {tile.loading ? (
                    <Skeleton className="h-10 w-20 rounded-full" />
                  ) : (
                    <span className="font-display text-4xl font-extrabold leading-none tracking-[-.04em] text-primary sm:text-5xl">
                      {tile.value}
                    </span>
                  )}
                </>
              );

              return (
                <motion.div
                  key={tile.label}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    ease: EASE,
                    delay: 0.3 + index * 0.08,
                  }}
                >
                  {tile.href ? (
                    <a
                      href={tile.href}
                      className={`${tileBase} h-full border border-border bg-background/60 text-brand-ink transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
                    >
                      {content}
                    </a>
                  ) : (
                    <div
                      className={`${tileBase} h-full border border-border bg-background/60 text-brand-ink`}
                    >
                      {content}
                    </div>
                  )}
                </motion.div>
              );
            })}

            {/* Availability, as the fourth small tile */}
            {profileLoading ? (
              <Skeleton className="min-h-32 rounded-3xl sm:min-h-36" />
            ) : (
              profile && (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease: EASE, delay: 0.54 }}
                  className={`${tileBase} transition-colors duration-300 ${
                    available
                      ? "bg-brand-lime text-brand-ink"
                      : "border border-border bg-background/60 text-brand-ink"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium opacity-70">
                      Availability
                    </span>
                    <Switch
                      aria-label="Toggle availability"
                      isSelected={profile.availabilityStatus}
                      onChange={(checked) => toggleAvailability(checked)}
                      isDisabled={togglingAvailability}
                    />
                  </div>
                  <div>
                    <p className="font-heading text-xl font-semibold leading-tight tracking-[-.02em] sm:text-2xl">
                      {available ? "Accepting work" : "Unavailable"}
                    </p>
                    <p className="mt-1 text-xs opacity-70 sm:text-sm">
                      {available
                        ? "New requests can reach you."
                        : "You are hidden from new requests."}
                    </p>
                  </div>
                </motion.div>
              )
            )}
          </div>

          {/* Nearby requests */}
          <section id="nearby" className="mt-14 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-primary sm:text-sm">
                  Opportunities
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-.04em] sm:text-5xl">
                  Nearby requests
                </h2>
              </div>

              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => void refetchNearbyRequests()}
                isDisabled={nearbyLoading || !coords || !profile}
              >
                <RefreshCw
                  className={nearbyFetching ? "animate-spin" : undefined}
                />
                {nearbyFetching && !nearbyLoading ? "Updating" : "Refresh"}
              </Button>
            </div>

            {/* Loading */}
            {listLoading && (
              <div
                className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-5"
                role="status"
                aria-label="Loading nearby requests"
              >
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-56 rounded-3xl" />
                ))}
              </div>
            )}

            {/* Error */}
            {nearbyError && !nearbyLoading && (
              <div className="mt-6">
                <ErrorState
                  title="Nearby requests could not load"
                  description="Try again to see jobs in your area."
                  onRetry={() => {
                    void refetchNearbyRequests();
                  }}
                />
              </div>
            )}

            {/* Empty */}
            {listReady && requests.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
                className="mt-6 rounded-3xl bg-brand-ink p-6 text-white sm:p-12"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <Sparkles className="size-7" strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="mt-6 max-w-xl text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-6xl">
                  You&apos;re{" "}
                  <span className="text-brand-lime">all caught up.</span>
                </h3>
                <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
                  New jobs inside your service radius appear here in real time.
                </p>
              </motion.div>
            )}

            {/* Requests */}
            {listReady && requests.length > 0 && (
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 lg:gap-5">
                {requests.map((request, index) => (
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
                        href={`/t/service-requests/${request.id}`}
                        className="group flex h-full flex-col gap-5 rounded-3xl border border-border bg-background p-5 transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <UrgencyBadge level={request.urgencyLevel} />

                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-foreground/5 px-3 py-1.5 text-xs font-semibold text-foreground/80">
                            <MapPin
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            {(request.distanceMeters / 1000).toFixed(1)} km
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="line-clamp-2 font-heading text-xl font-semibold leading-tight tracking-[-.02em] text-brand-ink transition-colors group-hover:text-primary sm:text-2xl">
                              {request.title}
                            </h3>
                            <span className="mt-1.5 shrink-0 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                              #{request.id.slice(0, 6).toUpperCase()}
                            </span>
                          </div>
                          {request.description !== request.title && (
                            <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                              {request.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/70 pt-4">
                          <div>
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                              <Banknote
                                className="size-3.5 text-primary"
                                aria-hidden
                              />
                              Budget
                            </span>
                            <p className="mt-1 font-display text-3xl font-extrabold leading-none tracking-[-.03em] text-brand-ink">
                              <span className="me-1.5 text-xs font-bold text-muted-foreground">
                                PKR
                              </span>
                              {Number(request.budget).toLocaleString("en-PK")}
                            </p>
                          </div>
                          <span
                            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                            aria-hidden
                          >
                            <ArrowUpRight className="size-5" />
                          </span>
                        </div>
                      </Link>
                    </motion.div>
                  </motion.li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </MotionConfig>
  );
};

export default TechnicianDashboard;