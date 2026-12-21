"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowUpRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { ErrorState } from "@/components/ui/data-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getAdminUsers,
  updateAdminUserStatus,
  type AdminUser,
} from "@/mutations/admin";

const EASE = [0.22, 1, 0.36, 1] as const;
const ALL = "all";

const ROLE_OPTIONS = [
  { value: ALL, label: "All roles" },
  { value: "CUSTOMER", label: "Customer" },
  { value: "TECHNICIAN", label: "Technician" },
  { value: "ADMIN", label: "Admin" },
];

const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "DEACTIVATED", label: "Deactivated" },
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

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const users = useQuery({
    queryKey: ["admin-users", query, role, status, page],
    queryFn: () =>
      getAdminUsers({
        query: query || undefined,
        role: role || undefined,
        status: status || undefined,
        page,
      }),
  });

  const update = useMutation({
    mutationFn: ({
      id,
      nextStatus,
    }: {
      id: string;
      nextStatus: AdminUser["status"];
    }) => updateAdminUserStatus(id, nextStatus),
    onSuccess: (result) => {
      if (result.success) {
        toast.success("Account status updated.");
        void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
        void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      } else {
        toast.error(
          result.errors.form?.[0] ?? "Could not update this account.",
        );
      }
    },
  });

  const result = users.data?.success ? users.data.data : null;
  const items = result?.items ?? [];
  const pageCount = Math.max(
    1,
    Math.ceil((result?.total ?? 0) / (result?.limit ?? 20)),
  );

  const loading = users.isLoading;
  const failed = users.isError || users.data?.success === false;
  const empty = !loading && !failed && items.length === 0;
  const hasItems = !loading && !failed && items.length > 0;
  const filtered = Boolean(query || role || status);

  function clearFilters() {
    setSearch("");
    setQuery("");
    setRole("");
    setStatus("");
    setPage(1);
  }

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
                Account control
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Users
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Find any account, inspect its record and control access.
              </p>
            </div>

            {result && (
              <div className="flex items-center gap-4 rounded-3xl bg-brand-ink px-6 py-4 text-white">
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <Users className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-3xl font-extrabold leading-none tracking-[-.03em]">
                    {result.total}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/65">
                    matching {result.total === 1 ? "user" : "users"}
                  </p>
                </div>
              </div>
            )}
          </motion.header>

          {/* Toolbar */}
          <div className="mt-10 flex flex-col gap-3 lg:flex-row lg:items-center">
            <form
              role="search"
              className="relative block flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setQuery(search.trim());
              }}
            >
              <label className="block">
                <span className="sr-only">Search users</span>
                <Search
                  className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    if (event.target.value === "" && query) {
                      setQuery("");
                      setPage(1);
                    }
                  }}
                  placeholder="Search name or email"
                  className="h-12 w-full rounded-full border border-border bg-card ps-11 pe-28 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
                />
              </label>
              <Button
                type="submit"
                className="absolute inset-e-1 top-1/2 h-10 -translate-y-1/2 px-5 text-sm"
              >
                Search
              </Button>
            </form>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Select
                aria-label="Filter by role"
                value={role || ALL}
                onChange={(key) => {
                  setRole(key === ALL ? "" : String(key));
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-12 w-full rounded-full border border-border px-5 text-sm font-semibold sm:w-44"
                  aria-label="Filter by role"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} id={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                aria-label="Filter by status"
                value={status || ALL}
                onChange={(key) => {
                  setStatus(key === ALL ? "" : String(key));
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-12 w-full rounded-full border border-border px-5 text-sm font-semibold sm:w-44"
                  aria-label="Filter by status"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} id={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {filtered && (
                <Button
                  variant="outline"
                  className="h-12 px-5"
                  onPress={clearFilters}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Loading */}
          {loading && (
            <div
              className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
              role="status"
              aria-label="Loading users"
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-4 p-5">
                  <Skeleton className="size-12 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-1/3 rounded-full" />
                    <Skeleton className="h-4 w-1/2 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {failed && (
            <div className="mt-6">
              <ErrorState
                title="Users could not load"
                onRetry={() => {
                  void users.refetch();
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
                    No matching users
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Clear the filters or try another name or email.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="h-11 px-5"
                onPress={clearFilters}
              >
                Clear filters
              </Button>
            </div>
          )}

          {/* List */}
          {hasItems && (
            <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {items.map((user, index) => {
                const initials =
                  `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() ||
                  "?";
                const canAct = user.role !== "ADMIN";
                const suspending =
                  update.isPending &&
                  update.variables?.id === user.id &&
                  update.variables.nextStatus === "SUSPENDED";

                return (
                  <motion.li
                    key={user.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      ease: EASE,
                      delay: Math.min(index, 8) * 0.04,
                    }}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
                  >
                    <Link
                      href={`/a/users/${user.id}`}
                      className="group flex min-w-0 flex-1 items-center gap-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                        aria-hidden
                      >
                        {initials}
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
                        <h2 className="mt-2 truncate font-heading text-lg font-semibold tracking-[-.01em] group-hover:text-primary sm:text-xl">
                          {user.firstName} {user.lastName}
                        </h2>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {user.email}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarClock
                              className="size-3.5 text-primary"
                              aria-hidden
                            />
                            Joined {formatDate(user.createdAt)}
                          </span>
                          <span>{user.authProvider} login</span>
                        </p>
                      </div>
                    </Link>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canAct && user.status === "ACTIVE" && (
                        <Button
                          variant="destructive"
                          className="h-11 px-5"
                          isDisabled={update.isPending}
                          onPress={() =>
                            update.mutate({
                              id: user.id,
                              nextStatus: "SUSPENDED",
                            })
                          }
                        >
                          {suspending ? "Suspending…" : "Suspend"}
                        </Button>
                      )}
                      {canAct && user.status !== "ACTIVE" && (
                        <Button
                          variant="outline"
                          className="h-11 px-5"
                          isDisabled={update.isPending}
                          onPress={() =>
                            update.mutate({
                              id: user.id,
                              nextStatus: "ACTIVE",
                            })
                          }
                        >
                          Reactivate
                        </Button>
                      )}
                      <Link
                        href={`/a/users/${user.id}`}
                        aria-label={`View ${user.firstName} ${user.lastName}`}
                        className="hidden size-11 items-center justify-center rounded-full border border-border text-foreground transition-all duration-300 hover:rotate-45 hover:border-brand-lime hover:bg-brand-lime hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none sm:flex"
                      >
                        <ArrowUpRight className="size-5" aria-hidden />
                      </Link>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}

          {/* Pagination */}
          {hasItems && (
            <div className="mt-6 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">
                Page {page} of {pageCount}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  isDisabled={page <= 1}
                  onPress={() => setPage((current) => current - 1)}
                >
                  <ChevronLeft aria-hidden /> Previous
                </Button>
                <Button
                  variant="outline"
                  isDisabled={page >= pageCount}
                  onPress={() => setPage((current) => current + 1)}
                >
                  Next <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}