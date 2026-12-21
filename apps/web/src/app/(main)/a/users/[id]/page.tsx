"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowLeft,
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  Loader2,
  Mail,
  MessageSquare,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { ErrorState } from "@/components/ui/data-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminUser,
  updateAdminUserStatus,
  type AdminUser,
} from "@/mutations/admin";

const EASE = [0.22, 1, 0.36, 1] as const;

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-brand-lime text-brand-ink",
  SUSPENDED: "bg-danger-soft text-danger-strong",
  DEACTIVATED: "bg-muted text-muted-foreground",
};

const chipClass =
  "inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-muted-foreground";

const capitalize = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase();

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold">{value}</dd>
    </div>
  );
}

function Panel({
  title,
  id,
  className = "",
  children,
}: {
  title: string;
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`rounded-3xl border border-border bg-card p-6 sm:p-8 ${className}`}
    >
      <h2
        id={id}
        className="text-sm font-bold uppercase tracking-[.16em] text-primary"
      >
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) {
  return (
    <div className="flex flex-col justify-between gap-6 rounded-3xl border border-border bg-card p-5 sm:p-6">
      <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
        <Icon className="size-4 text-primary" aria-hidden />
        {label}
      </dt>
      <dd className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
        {value}
      </dd>
    </div>
  );
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [bioOpen, setBioOpen] = useState(false);

  const query = useQuery({
    queryKey: ["admin-user", id],
    queryFn: () => getAdminUser(id),
  });

  const update = useMutation({
    mutationFn: (status: AdminUser["status"]) =>
      updateAdminUserStatus(id, status),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Account access updated.");
        void queryClient.invalidateQueries({ queryKey: ["admin-user", id] });
        void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
        void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      } else {
        toast.error(
          result.errors.form?.[0] ?? "Could not update this account.",
        );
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-3xl" />
            ))}
          </div>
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

  const user = query.data.data;
  const customer = user.customerProfile;
  const technician = user.technicianProfile;
  const fullName = `${user.firstName} ${user.lastName}`;
  const initials =
    `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() ||
    "?";
  const bio = technician?.bio ?? "";
  const bioLong = bio.length > 220;

  const jobCount =
    customer?._count.serviceRequests ??
    technician?._count.serviceRequests ??
    0;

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
              href="/a/users"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Users
            </Link>

            <div className="mt-6">
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                {user.role.toLowerCase()} account
              </p>
            </div>
          </motion.header>

          {/* Hero */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="relative mt-4 overflow-hidden rounded-[2rem] bg-brand-ink p-6 text-white sm:p-8"
          >
            <div
              aria-hidden
              className="absolute -end-16 -top-24 size-64 rounded-full bg-brand-lime/20 blur-2xl"
            />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-5">
                <span
                  className="flex size-20 shrink-0 items-center justify-center rounded-full bg-brand-lime font-display text-2xl font-extrabold text-brand-ink sm:size-24 sm:text-3xl"
                  aria-hidden
                >
                  {initials}
                </span>
                <div className="min-w-0">
                  <h1 className="break-words font-display text-3xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl">
                    {fullName}
                  </h1>
                  <p className="mt-3 flex min-w-0 items-center gap-2 text-sm text-white/70">
                    <Mail className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                <span
                  className={`rounded-full px-4 py-2 text-sm font-bold ${
                    STATUS_STYLE[user.status] ?? "bg-white/10 text-white"
                  }`}
                >
                  {capitalize(user.status)}
                </span>
                <span className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white/80">
                  {user.authProvider} login
                </span>
              </div>
            </div>
          </motion.section>

          {/* Activity */}
          <motion.dl
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
            className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <Stat
              icon={BriefcaseBusiness}
              label={user.role === "CUSTOMER" ? "Requests" : "Assigned jobs"}
              value={jobCount}
            />
            <Stat
              icon={MessageSquare}
              label="Messages"
              value={user._count.messages}
            />
            <Stat
              icon={Bell}
              label="Notifications"
              value={user._count.notifications}
            />
            <Stat
              icon={ShieldCheck}
              label="Disputes opened"
              value={user._count.disputesOpened}
            />
          </motion.dl>

          <div className="mt-3 grid gap-3 lg:grid-cols-[1.5fr_1fr]">
            {/* Records */}
            <div className="space-y-3">
              <Panel title="Account record" id="account-heading">
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Info label="Email" value={user.email} />
                  <Info
                    label="Email verified"
                    value={user.emailVerified ? "Yes" : "No"}
                  />
                  <Info
                    label="Onboarding"
                    value={user.hadOnboarded ? "Complete" : "Incomplete"}
                  />
                  <Info label="Joined" value={formatDateTime(user.createdAt)} />
                  <Info
                    label="Last account update"
                    value={formatDateTime(user.updatedAt)}
                  />
                  <Info label="User ID" value={`#${user.id.split("-")[0]}`} />
                </dl>
              </Panel>

              {customer && (
                <Panel title="Customer profile" id="customer-heading">
                  <dl className="grid gap-5 sm:grid-cols-2">
                    <Info label="Phone" value={customer.phone} />
                    <Info
                      label="Service requests"
                      value={String(customer._count.serviceRequests)}
                    />
                    <Info
                      label="Ratings left"
                      value={String(customer._count.ratings)}
                    />
                    <Info
                      label="Address"
                      value={
                        customer.address
                          ? `${customer.address.street}, ${customer.address.city}, ${customer.address.country}`
                          : "Not provided"
                      }
                    />
                  </dl>
                </Panel>
              )}

              {technician && (
                <Panel title="Technician profile" id="technician-heading">
                  <dl className="grid gap-5 sm:grid-cols-2">
                    <Info
                      label="Phone"
                      value={technician.phone ?? "Not provided"}
                    />
                    <Info
                      label="Experience"
                      value={`${technician.experienceYears} years`}
                    />
                    <Info
                      label="Availability"
                      value={
                        technician.availabilityStatus
                          ? "Available"
                          : "Unavailable"
                      }
                    />
                    <Info
                      label="Service radius"
                      value={`${technician.serviceRadiusInKm} km`}
                    />
                    <Info
                      label="Verification"
                      value={technician.verification?.status ?? "Not submitted"}
                    />
                    <Info
                      label="Bids placed"
                      value={String(technician._count.bids)}
                    />
                  </dl>

                  {bio && (
                    <div className="mt-6">
                      <p className="text-xs font-medium text-muted-foreground">
                        Bio
                      </p>
                      <p
                        className={`mt-1 whitespace-pre-wrap text-pretty leading-7 ${
                          !bioOpen && bioLong ? "line-clamp-4" : ""
                        }`}
                      >
                        {bio}
                      </p>
                      {bioLong && (
                        <button
                          type="button"
                          aria-expanded={bioOpen}
                          onClick={() => setBioOpen((v) => !v)}
                          className="mt-1 min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline"
                        >
                          {bioOpen ? "Show less" : "Show more"}
                        </button>
                      )}
                    </div>
                  )}

                  {technician.serviceCategories.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {technician.serviceCategories.map((category) => (
                        <li
                          key={category.id}
                          className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary"
                        >
                          {category.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              )}
            </div>

            {/* Access controls */}
            <aside className="space-y-3 lg:self-start">
              <section
                aria-labelledby="access-heading"
                className="rounded-3xl bg-brand-ink p-6 text-white sm:p-8"
              >
                <h2
                  id="access-heading"
                  className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime"
                >
                  Access controls
                </h2>

                {user.role === "ADMIN" ? (
                  <p className="mt-4 text-sm leading-6 text-white/70">
                    Admin accounts cannot be changed from this panel.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3">
                    {user.status !== "ACTIVE" && (
                      <Button
                        variant="on-dark"
                        size="lg"
                        className="w-full"
                        isDisabled={update.isPending}
                        onPress={() => update.mutate("ACTIVE")}
                      >
                        {update.isPending && update.variables === "ACTIVE" && (
                          <Loader2 className="animate-spin" aria-hidden />
                        )}
                        Reactivate account
                      </Button>
                    )}
                    {user.status !== "SUSPENDED" && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="w-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
                        isDisabled={update.isPending}
                        onPress={() => update.mutate("SUSPENDED")}
                      >
                        {update.isPending &&
                          update.variables === "SUSPENDED" && (
                            <Loader2 className="animate-spin" aria-hidden />
                          )}
                        Suspend account
                      </Button>
                    )}
                    {user.status !== "DEACTIVATED" && (
                      <Button
                        variant="destructive"
                        size="lg"
                        className="w-full"
                        isDisabled={update.isPending}
                        onPress={() => update.mutate("DEACTIVATED")}
                      >
                        {update.isPending &&
                          update.variables === "DEACTIVATED" && (
                            <Loader2 className="animate-spin" aria-hidden />
                          )}
                        Deactivate account
                      </Button>
                    )}
                    <p className="pt-1 text-xs leading-5 text-white/60">
                      Suspension blocks sign-in until reactivated. Deactivation
                      is for accounts that should remain closed.
                    </p>
                  </div>
                )}
              </section>

              <div className="flex items-center gap-3 rounded-3xl border border-border bg-card p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <CalendarClock className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">
                    Member since
                  </p>
                  <p className="truncate font-heading text-base font-semibold">
                    {new Date(user.createdAt).toLocaleDateString("en-PK", {
                      dateStyle: "long",
                    })}
                  </p>
                </div>
              </div>

              {(customer || technician) && (
                <a
                  href={`mailto:${user.email}`}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Mail className="size-4" aria-hidden /> Contact user
                </a>
              )}
            </aside>
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}