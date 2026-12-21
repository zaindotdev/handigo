"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Gavel,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/data-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminDashboard } from "@/mutations/admin";

const EASE = [0.22, 1, 0.36, 1] as const;

type CountKey =
  | "users"
  | "activeJobs"
  | "completedJobs"
  | "openDisputes"
  | "pendingVerifications"
  | "customers"
  | "technicians";

type Tile = {
  key: CountKey;
  label: string;
  hint: string;
  noteKey?: CountKey;
  note?: string;
  icon: LucideIcon;
  href?: string;
};

// Ordered by how urgent they are for an admin
const TILES: Tile[] = [
  {
    key: "openDisputes",
    label: "Open disputes",
    hint: "Cases that need a decision",
    icon: Gavel,
    href: "/a/disputes",
  },
  {
    key: "pendingVerifications",
    label: "Pending checks",
    hint: "Technicians waiting for review",
    noteKey: "technicians",
    note: "technicians total",
    icon: ShieldCheck,
    href: "/a/verifications",
  },
  {
    key: "activeJobs",
    label: "Active jobs",
    hint: "Work in motion right now",
    noteKey: "completedJobs",
    note: "completed",
    icon: Activity,
  },
  {
    key: "users",
    label: "Registered users",
    hint: "Everyone on the marketplace",
    noteKey: "customers",
    note: "customers",
    icon: Users,
    href: "/a/users",
  },
];

const OTHER_STYLES = [
  { box: "bg-brand-lime text-brand-ink", num: "text-brand-ink" },
  { box: "border border-border bg-card text-foreground", num: "text-primary" },
  { box: "border border-border bg-card text-foreground", num: "text-primary" },
];

const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-brand-lime text-brand-ink",
  SUSPENDED: "bg-danger-soft text-danger-strong",
  DEACTIVATED: "bg-muted text-muted-foreground",
};

const ROLE_STYLE: Record<string, string> = {
  CUSTOMER: "bg-primary-soft text-primary",
  TECHNICIAN: "bg-brand-ink text-white",
  ADMIN: "bg-foreground/5 text-foreground",
};

const capitalize = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase();

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const initialsOf = (first?: string, last?: string) =>
  `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "?";

function Section({
  title,
  href,
  action,
  children,
}: {
  title: string;
  href: string;
  action: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold tracking-[-.03em] sm:text-3xl">
          {title}
        </h2>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {action}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ClearRow({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-dashed border-border bg-card p-5">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
        <CheckCircle2 className="size-5" aria-hidden />
      </span>
      <p className="font-heading text-base font-semibold">{text}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const query = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: getAdminDashboard,
  });

  const dashboard = query.data?.success ? query.data.data : null;
  const loading = query.isLoading;
  const failed = query.isError || (query.data && !query.data.success);

  const value = (key: CountKey) => dashboard?.[key] ?? 0;
  const lead = TILES.find((t) => value(t.key) > 0) ?? TILES[TILES.length - 1];
  const others = TILES.filter((t) => t !== lead);

  const LeadIcon = lead.icon;
  const leadInner = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-lime px-3 py-1 text-xs font-bold uppercase tracking-[.1em] text-brand-ink">
          <LeadIcon className="size-3.5" aria-hidden />
          {lead.label}
        </span>
        {lead.href && (
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
            <ArrowUpRight className="size-5" aria-hidden />
          </span>
        )}
      </div>
      <div>
        <p className="font-display text-[clamp(6rem,14vw,11rem)] font-extrabold leading-[.8] tracking-[-.05em] text-brand-lime">
          {value(lead.key)}
        </p>
        <p className="mt-4 text-white/70">{lead.hint}</p>
      </div>
    </>
  );
  const leadClass =
    "group col-span-2 flex min-h-56 flex-col justify-between rounded-3xl bg-brand-ink p-6 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-8 lg:row-span-2 lg:min-h-80";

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
            <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
              Operations desk
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
              Overview
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              What needs you first, and how the marketplace is doing.
            </p>
          </motion.header>

          {failed && (
            <div className="mt-8">
              <ErrorState
                title="Could not load the admin overview"
                onRetry={() => {
                  void query.refetch();
                }}
              />
            </div>
          )}

          {/* Stats */}
          {loading && (
            <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-2 lg:gap-4">
              <Skeleton className="col-span-2 h-56 rounded-3xl lg:row-span-2 lg:h-80" />
              <Skeleton className="h-32 rounded-3xl" />
              <Skeleton className="h-32 rounded-3xl" />
              <Skeleton className="col-span-2 h-32 rounded-3xl" />
            </div>
          )}

          {dashboard && (
            <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-2 lg:gap-4">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE, delay: 0.1 }}
                whileHover={{ y: -4 }}
                className="col-span-2 lg:row-span-2"
              >
                {lead.href ? (
                  <Link href={lead.href} className={`${leadClass} h-full`}>
                    {leadInner}
                  </Link>
                ) : (
                  <div className={`${leadClass} h-full`}>{leadInner}</div>
                )}
              </motion.div>

              {others.map((tile, index) => {
                const Icon = tile.icon;
                const style = OTHER_STYLES[index];
                const inner = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium opacity-80">
                        {tile.label}
                      </span>
                      <Icon className="size-4 opacity-70" aria-hidden />
                    </div>
                    <div>
                      <span
                        className={`font-display text-5xl font-extrabold leading-none tracking-[-.04em] ${style.num}`}
                      >
                        {value(tile.key)}
                      </span>
                      {tile.noteKey && (
                        <p className="mt-1 text-xs font-medium opacity-70">
                          {value(tile.noteKey)} {tile.note}
                        </p>
                      )}
                    </div>
                  </>
                );
                const cls = `flex h-full min-h-32 flex-col justify-between rounded-3xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${style.box}`;

                return (
                  <motion.div
                    key={tile.key}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.55,
                      ease: EASE,
                      delay: 0.18 + index * 0.08,
                    }}
                    whileHover={{ y: -4 }}
                    className={index === 2 ? "col-span-2" : undefined}
                  >
                    {tile.href ? (
                      <Link href={tile.href} className={cls}>
                        {inner}
                      </Link>
                    ) : (
                      <div className={cls}>{inner}</div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Queues */}
          {dashboard && (
            <div className="mt-14 grid gap-10 xl:grid-cols-2">
              <Section
                title="Latest disputes"
                href="/a/disputes"
                action="View all"
              >
                {dashboard.recentDisputes.length === 0 ? (
                  <ClearRow text="No disputes need attention" />
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                    {dashboard.recentDisputes.map((dispute) => {
                      const open = dispute.status === "OPEN";
                      return (
                        <li key={dispute.id}>
                          <Link
                            href={`/a/disputes/${dispute.id}`}
                            className="group flex items-center justify-between gap-4 p-4 transition-colors hover:bg-foreground/[.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-heading text-base font-semibold group-hover:text-primary">
                                {dispute.serviceRequest?.title}
                              </p>
                              <p className="mt-1 truncate text-xs text-muted-foreground">
                                {dispute.openedBy?.firstName}{" "}
                                {dispute.openedBy?.lastName} ·{" "}
                                {formatDate(dispute.createdAt)}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                open
                                  ? "bg-danger-soft text-danger-strong"
                                  : "bg-foreground/5 text-foreground"
                              }`}
                            >
                              {capitalize(dispute.status.replaceAll("_", " "))}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>

              <Section
                title="New verifications"
                href="/a/verifications"
                action="View all"
              >
                {dashboard.recentVerifications.length === 0 ? (
                  <ClearRow text="Verification queue is clear" />
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                    {dashboard.recentVerifications.map((verification) => {
                      const user = verification.technician.user;
                      return (
                        <li key={verification.id}>
                          <Link
                            href="/a/verifications"
                            className="group flex items-center gap-4 p-4 transition-colors hover:bg-foreground/[.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
                          >
                            <span
                              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                              aria-hidden
                            >
                              {initialsOf(user.firstName, user.lastName)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-heading text-base font-semibold group-hover:text-primary">
                                {user.firstName} {user.lastName}
                              </p>
                              <p className="mt-1 truncate text-xs text-muted-foreground">
                                {user.email} ·{" "}
                                {formatDate(verification.submittedAt)}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-brand-lime px-2.5 py-0.5 text-xs font-bold text-brand-ink">
                              Pending
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>
            </div>
          )}

          {/* Newest accounts */}
          {dashboard && (
            <div className="mt-14">
              <Section
                title="Newest accounts"
                href="/a/users"
                action="Manage users"
              >
                {dashboard.recentUsers.length === 0 ? (
                  <div className="flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="font-heading text-base font-semibold">
                      No accounts yet
                    </p>
                    <Button
                      variant="outline"
                      className="h-11 px-5"
                      onPress={() => {
                        void query.refetch();
                      }}
                    >
                      Refresh
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                    {dashboard.recentUsers.map((user) => (
                      <li key={user.id}>
                        <Link
                          href={`/a/users/${user.id}`}
                          className="group flex items-center gap-4 p-4 transition-colors hover:bg-foreground/[.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
                        >
                          <span
                            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                            aria-hidden
                          >
                            {initialsOf(user.firstName, user.lastName)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  ROLE_STYLE[user.role] ??
                                  "bg-foreground/5 text-foreground"
                                }`}
                              >
                                {capitalize(user.role)}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  STATUS_STYLE[user.status] ??
                                  "bg-foreground/5 text-foreground"
                                }`}
                              >
                                {capitalize(user.status)}
                              </span>
                            </div>
                            <p className="mt-1.5 truncate font-heading text-base font-semibold group-hover:text-primary">
                              {user.firstName} {user.lastName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {user.email}
                            </p>
                          </div>
                          <span className="hidden shrink-0 text-xs font-medium text-muted-foreground sm:block">
                            {formatDate(user.createdAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}