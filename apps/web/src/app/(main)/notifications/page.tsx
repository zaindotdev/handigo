"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  Loader2,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/data-state";
import { categoryOf } from "@/components/notifications/notification-toast";
import { toWebUrl } from "@/lib/push";
import {
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  notificationKeys,
  updateNotificationPreferences,
  type NotificationItem,
  type NotificationPreferences,
  type UpdateNotificationPreferencesInput,
} from "@/mutations/notifications";

const MotionOverlay = motion.create(ModalOverlay);
const MotionModal = motion.create(Modal);

const EASE = [0.22, 1, 0.36, 1] as const;
const PAGE_SIZE = 20;

type Filter = "all" | "unread";

type PreferenceKey =
  | "jobs"
  | "bids"
  | "messages"
  | "payments"
  | "verification"
  | "marketing";

const PREFERENCE_ROWS: Array<{
  key: PreferenceKey;
  label: string;
  description: string;
}> = [
  { key: "jobs", label: "Jobs", description: "Status changes on your jobs" },
  { key: "bids", label: "Offers", description: "New and updated offers" },
  { key: "messages", label: "Messages", description: "New chat messages" },
  { key: "payments", label: "Payments", description: "Payment updates" },
  {
    key: "verification",
    label: "Verification",
    description: "Identity check results",
  },
  {
    key: "marketing",
    label: "Tips and promotions",
    description: "News from Handigo",
  },
];

function formatTime(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
  });
}

function dayLabel(iso: string) {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round(
    (startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return "Earlier";
}

function groupByDay(items: NotificationItem[]) {
  const groups: Array<{ label: string; items: NotificationItem[] }> = [];
  for (const item of items) {
    const label = dayLabel(item.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

// ---------------------------------------------------------------------------
// Preferences bottom sheet
// ---------------------------------------------------------------------------

function PreferencesSheet({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: notificationKeys.preferences,
    queryFn: getNotificationPreferences,
    enabled: isOpen,
  });
  const preferences = query.data?.success ? query.data.data : undefined;

  const update = useMutation({
    mutationFn: (input: UpdateNotificationPreferencesInput) =>
      updateNotificationPreferences(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.preferences });
      const previous = queryClient.getQueryData(notificationKeys.preferences);
      queryClient.setQueryData(
        notificationKeys.preferences,
        (old: typeof query.data) =>
          old?.success
            ? { ...old, data: { ...old.data, ...input } }
            : old,
      );
      return { previous };
    },
    onError: (_error, _input, context) => {
      queryClient.setQueryData(notificationKeys.preferences, context?.previous);
      toast.error("Could not save that change.");
    },
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Could not save that change.");
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.preferences,
      });
    },
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <MotionOverlay
          isOpen
          onOpenChange={onOpenChange}
          isDismissable
          className="fixed inset-0 z-50 flex items-end justify-center bg-brand-ink/50 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <MotionModal
            className="w-full max-w-xl outline-none"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <AriaDialog
              aria-label="Notification preferences"
              className="flex max-h-[92dvh] flex-col rounded-t-4xl bg-background px-5 pt-3 shadow-2xl outline-none sm:px-6"
            >
              <span
                className="mx-auto mb-4 block h-1 w-10 shrink-0 rounded-full bg-foreground/15"
                aria-hidden
              />

              <div className="flex shrink-0 items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
                    Choose what you get
                  </p>
                  <Heading
                    slot="title"
                    className="mt-1 font-display text-3xl font-extrabold tracking-[-.04em]"
                  >
                    Preferences
                  </Heading>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close"
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>

              <ul className="mt-6 flex-1 divide-y divide-border overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                {PREFERENCE_ROWS.map((row) => (
                  <li
                    key={row.key}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-heading text-base font-semibold">
                        {row.label}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {row.description}
                      </p>
                    </div>
                    {preferences ? (
                      <Switch
                        aria-label={row.label}
                        isSelected={
                          (preferences as NotificationPreferences)[row.key]
                        }
                        onChange={(checked) =>
                          update.mutate({
                            [row.key]: checked,
                          } as UpdateNotificationPreferencesInput)
                        }
                      />
                    ) : (
                      <Skeleton className="h-6 w-11 rounded-full" />
                    )}
                  </li>
                ))}
              </ul>
            </AriaDialog>
          </MotionModal>
        </MotionOverlay>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const [prefsOpen, setPrefsOpen] = useState(false);

  const list = useInfiniteQuery({
    queryKey: notificationKeys.list({ limit: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const result = await getNotifications({
        limit: PAGE_SIZE,
        cursor: pageParam,
      });
      if (!result.success) {
        throw new Error(
          result.errors.form?.[0] ?? "Notifications could not load.",
        );
      }
      return result.data;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const unread = useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: getUnreadNotificationCount,
  });
  const unreadCount = unread.data?.success ? unread.data.data.count : 0;

  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

  const markRead = useMutation({
    mutationFn: (id: string) => markNotificationAsRead(id),
    onSuccess: refresh,
  });

  const markAll = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: (result) => {
      if (result.success) {
        toast.success(
          result.data.updated > 0
            ? "All notifications marked as read."
            : "Nothing to mark.",
        );
      } else {
        toast.error(result.errors.form?.[0] ?? "Could not mark them as read.");
      }
      refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Could not delete it.");
      }
      refresh();
    },
  });

  const items = useMemo(
    () => list.data?.pages.flatMap((page) => page.items) ?? [],
    [list.data],
  );
  const visible = filter === "unread" ? items.filter((i) => !i.readAt) : items;
  const groups = useMemo(() => groupByDay(visible), [visible]);

  const loading = list.isLoading;
  const failed = list.isError;
  const empty = !loading && !failed && visible.length === 0;
  const hasItems = !loading && !failed && visible.length > 0;

  const openItem = (item: NotificationItem) => {
    if (!item.readAt) markRead.mutate(item.id);
    const raw = item.data?.url;
    if (typeof raw === "string") router.push(toWebUrl(raw));
  };

  const tabs: Array<{ key: Filter; label: string; count?: number }> = [
    { key: "all", label: "All" },
    { key: "unread", label: "Unread", count: unreadCount },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <Button variant="outline" className='mb-4' onPress={() => router.back()}>
            <ChevronLeft className="size-5" aria-hidden />
            Back
          </Button>
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Your updates
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Notifications
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : "You're all caught up"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="lg"
                className="gap-2"
                onPress={() => setPrefsOpen(true)}
              >
                <SlidersHorizontal className="size-4" aria-hidden />
                Preferences
              </Button>
              <Button
                size="lg"
                className="gap-2"
                isDisabled={unreadCount === 0 || markAll.isPending}
                onPress={() => markAll.mutate()}
              >
                {markAll.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <CheckCheck className="size-4" aria-hidden />
                )}
                Mark all read
              </Button>
            </div>
          </motion.header>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Filter notifications"
            className="mt-10 flex gap-6 border-b border-border"
          >
            {tabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`relative flex min-h-11 shrink-0 cursor-pointer items-center gap-2 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        active
                          ? "bg-brand-ink text-white"
                          : "bg-foreground/5 text-foreground/60"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="notifications-tab-underline"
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
              aria-label="Loading notifications"
            >
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-5">
                  <Skeleton className="size-11 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-4 w-1/4 rounded-full" />
                    <Skeleton className="h-5 w-2/3 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {failed && (
            <div className="mt-6">
              <ErrorState
                title="Notifications could not load"
                onRetry={() => {
                  void list.refetch();
                }}
              />
            </div>
          )}

          {/* Empty */}
          {empty && (
            <div className="mt-6 rounded-3xl border border-dashed border-border bg-card p-10 text-center sm:p-16">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                <Bell className="size-7" strokeWidth={1.75} aria-hidden />
              </span>
              <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-.03em]">
                {filter === "unread" ? "Nothing unread" : "No notifications yet"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                {filter === "unread"
                  ? "You've read everything."
                  : "Offers, messages and job updates show up here."}
              </p>
            </div>
          )}

          {/* List */}
          {hasItems &&
            groups.map((group) => (
              <section key={group.label} className="mt-8">
                <h2 className="px-1 text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                  {group.label}
                </h2>
                <ul className="mt-3 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                  <AnimatePresence initial={false}>
                    {group.items.map((item, index) => {
                      const { label, icon: Icon } = categoryOf(item.type);
                      const isUnread = !item.readAt;
                      const deleting =
                        remove.isPending && remove.variables === item.id;

                      return (
                        <motion.li
                          key={item.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: deleting ? 0.4 : 1, y: 0 }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{
                            duration: 0.4,
                            ease: EASE,
                            delay: Math.min(index, 8) * 0.04,
                          }}
                          className={`flex items-center ${
                            isUnread ? "bg-brand-lime/10" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openItem(item)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 p-4 text-start transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
                          >
                            <span
                              className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
                                isUnread
                                  ? "bg-brand-ink text-brand-lime"
                                  : "bg-foreground/5 text-foreground/60"
                              }`}
                              aria-hidden
                            >
                              <Icon className="size-5" />
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-primary">
                                {label}
                                <span className="font-medium normal-case tracking-normal text-muted-foreground">
                                  {formatTime(item.createdAt)}
                                </span>
                              </span>
                              <span
                                className={`mt-0.5 block truncate font-heading text-base tracking-[-.01em] ${
                                  isUnread ? "font-semibold" : "font-medium"
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-sm leading-5 text-muted-foreground">
                                {item.body}
                              </span>
                            </span>

                            {isUnread && (
                              <>
                                <span
                                  className="size-2.5 shrink-0 rounded-full bg-primary"
                                  aria-hidden
                                />
                                <span className="sr-only">Unread</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete notification: ${item.title}`}
                            disabled={deleting}
                            onClick={() => remove.mutate(item.id)}
                            className="me-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed sm:me-3"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              </section>
            ))}

          {/* Load more */}
          {hasItems && list.hasNextPage && (
            <div className="mt-8 flex justify-center">
              <Button
                variant="outline"
                size="lg"
                isDisabled={list.isFetchingNextPage}
                onPress={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage && (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                )}
                Load more
              </Button>
            </div>
          )}
        </div>
      </main>

      <PreferencesSheet isOpen={prefsOpen} onOpenChange={setPrefsOpen} />
    </MotionConfig>
  );
}