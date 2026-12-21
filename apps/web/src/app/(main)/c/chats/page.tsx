"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { MessageSquare, Pin, Search } from "lucide-react";

import { useSocket } from "@/context/socket-context";
import {
  getConversations,
  type ConversationSummary,
} from "@/mutations/coversations";
import { GetMeQuery } from "@/mutations/auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/data-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ConversationMenu } from "@/components/chat/conversation-menu";
import { useUnreadCount } from "@/hooks/use-conversation-actions";
import { usePresence } from "@/hooks/use-presence";

const EASE = [0.22, 1, 0.36, 1] as const;

function formatTimestamp(iso: string) {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();

  return isToday
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("en-PK", { day: "numeric", month: "short" });
}

function participantName(
  conversation: ConversationSummary,
  currentUserId: string,
) {
  const participant = conversation.participants.find(
    (item) => item.userId !== currentUserId,
  );

  if (!participant) {
    return conversation.serviceRequest?.title ?? "Direct conversation";
  }
  return `${participant.user.firstName} ${participant.user.lastName}`;
}

function ChatsPage() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const [search, setSearch] = useState("");
  const { data: unreadTotal = 0 } = useUnreadCount();

  const {
    data: meResult,
    isLoading: isMeLoading,
    isError: isMeError,
  } = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
  });
  const currentUser = meResult?.success ? meResult.data : undefined;

  const {
    data: conversationsResult,
    isLoading: areConversationsLoading,
    isError: areConversationsError,
    refetch,
  } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => getConversations(),
    enabled: Boolean(currentUser),
  });

  useEffect(() => {
    if (!socket) return;

    const refreshConversations = () => {
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

    socket.on("message.created", refreshConversations);
    socket.on("bid.accepted", refreshConversations);
    return () => {
      socket.off("message.created", refreshConversations);
      socket.off("bid.accepted", refreshConversations);
    };
  }, [socket, queryClient]);

  const allConversations = useMemo(
    () =>
      conversationsResult?.success && currentUser
        ? conversationsResult.data.data
        : [],
    [conversationsResult, currentUser],
  );

  const otherUserIds = useMemo(
    () =>
      currentUser
        ? allConversations
            .map(
              (c) => c.participants.find((p) => p.userId !== currentUser.id)?.userId,
            )
            .filter((id): id is string => Boolean(id))
        : [],
    [allConversations, currentUser],
  );
  const { isOnline } = usePresence(otherUserIds);

  const conversations = useMemo(() => {
    if (!currentUser) return [];

    const term = search.trim().toLowerCase();
    if (!term) return allConversations;

    return allConversations.filter((conversation) => {
      const name = participantName(conversation, currentUser.id);
      const lastMessage = conversation.messages[0];
      const lastMessageText =
        lastMessage?.content || lastMessage?.attachments?.[0]?.name || "";
      const requestTitle = conversation.serviceRequest?.title ?? "";

      return [name, lastMessageText, requestTitle].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [allConversations, currentUser, search]);

  const loading = isMeLoading || areConversationsLoading;
  const failed =
    isMeError ||
    areConversationsError ||
    (meResult && !meResult.success) ||
    (conversationsResult && !conversationsResult.success);
  const empty = !loading && !failed && allConversations.length === 0;
  const hasConversations = !loading && !failed && allConversations.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Your inbox
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Messages
              </h1>
              {hasConversations && (
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  {allConversations.length}{" "}
                  {allConversations.length === 1
                    ? "conversation"
                    : "conversations"}
                  {unreadTotal > 0 && (
                    <span className="rounded-full bg-brand-lime px-2 py-0.5 text-xs font-bold text-brand-ink">
                      {unreadTotal} unread
                    </span>
                  )}
                </p>
              )}
            </div>

            {hasConversations && (
              <label className="relative block">
                <span className="sr-only">Search conversations</span>
                <Search
                  className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search conversations"
                  className="h-11 w-full rounded-full border border-border bg-card ps-10 pe-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:w-72"
                />
              </label>
            )}
          </motion.header>

          {loading && (
            <div
              className="mt-8 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card"
              role="status"
              aria-label="Loading conversations"
            >
              {[0, 1, 2, 3].map((i) => (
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

          {failed && (
            <div className="mt-8">
              <ErrorState
                title="Your conversations could not load"
                description="Try again to see your messages."
                onRetry={() => {
                  void refetch();
                }}
              />
            </div>
          )}

          {empty && (
            <div className="mt-8 rounded-3xl border border-dashed border-border bg-card p-10 text-center sm:p-16">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                <MessageSquare
                  className="size-7"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </span>
              <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-.03em]">
                No conversations yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                Message a pro to start talking about your job.
              </p>
            </div>
          )}

          {hasConversations && conversations.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-heading text-lg font-semibold">
                No conversations match “{search.trim()}”.
              </p>
              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => setSearch("")}
              >
                Clear search
              </Button>
            </div>
          )}

          {hasConversations && currentUser && conversations.length > 0 && (
            <ul className="mt-8 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
              {conversations.map((conversation, index) => {
                const name = participantName(conversation, currentUser.id);
                const other = conversation.participants.find(
                  (p) => p.userId !== currentUser.id,
                );
                const lastMessage = conversation.messages[0];
                const unread = conversation.unreadCount;
                const hasUnread = unread > 0 || conversation.markedUnread;
                const pinned = Boolean(conversation.pinnedAt);

                return (
                  <motion.li
                    key={conversation.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      ease: EASE,
                      delay: Math.min(index, 8) * 0.04,
                    }}
                    className="relative"
                  >
                    <Link
                      href={`/chats/m/${conversation.id}`}
                      className="group flex items-center gap-4 p-4 pe-16 transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:gap-5 sm:p-5 sm:pe-20"
                    >
                      <div className="relative shrink-0">
                        <UserAvatar user={other?.user} />
                        <span
                          className={`absolute bottom-0 inset-e-0 size-3 rounded-full border-2 border-card ${
                            isOnline(other?.userId)
                              ? "bg-primary"
                              : "bg-foreground/30"
                          }`}
                          aria-hidden
                        />
                        <span className="sr-only">
                          {isOnline(other?.userId) ? "Online" : "Offline"}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3
                            className={`flex min-w-0 items-center gap-1.5 font-heading text-lg tracking-[-.01em] ${
                              hasUnread ? "font-bold" : "font-semibold"
                            }`}
                          >
                            <span className="truncate">{name}</span>
                            {pinned && (
                              <Pin
                                className="size-3.5 shrink-0 text-primary"
                                aria-label="Pinned"
                              />
                            )}
                          </h3>
                          <span className="shrink-0 text-xs font-medium text-muted-foreground">
                            {formatTimestamp(
                              lastMessage?.createdAt ?? conversation.updatedAt,
                            )}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-3">
                          <p
                            className={`truncate text-sm ${
                              hasUnread
                                ? "font-medium text-foreground"
                                : "text-muted-foreground"
                            }`}
                          >
                            {lastMessage?.content ||
                              lastMessage?.attachments?.[0]?.name ||
                              conversation.serviceRequest?.title ||
                              "Start a conversation"}
                          </p>
                          {unread > 0 ? (
                            <span
                              className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-lime px-1.5 text-xs font-bold text-brand-ink"
                              aria-label={`${unread} unread`}
                            >
                              {unread > 99 ? "99+" : unread}
                            </span>
                          ) : conversation.markedUnread ? (
                            <span
                              className="size-2.5 shrink-0 rounded-full bg-brand-lime"
                              aria-label="Marked unread"
                            />
                          ) : null}
                        </div>
                      </div>
                    </Link>

                    <ConversationMenu
                      conversationId={conversation.id}
                      pinned={pinned}
                      hasUnread={hasUnread}
                      className="absolute inset-e-3 top-1/2 -translate-y-1/2 sm:inset-e-5"
                    />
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

export default ChatsPage;