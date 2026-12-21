"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Loader2, Pin, Search } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSocket } from "@/context/socket-context";
import {
  getConversations,
  type ConversationSummary,
} from "@/mutations/coversations";
import { GetMeQuery } from "@/mutations/auth";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ConversationMenu } from "@/components/chat/conversation-menu";
import { useUnreadCount } from "@/hooks/use-conversation-actions";
import { usePresence } from "@/hooks/use-presence";

function formatTimestamp(iso: string) {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();

  return isToday
    ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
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

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const [search, setSearch] = useState("");
  const activeChatId = pathname.match(/^\/chats\/m\/([^/]+)/)?.[1];
  const router = useRouter();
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
  } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => getConversations(),
    enabled: Boolean(currentUser),
  });

  useEffect(() => {
    if (!socket) return;

    const refreshConversations = () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

    socket.on("message.created", refreshConversations);
    socket.on("bid.accepted", refreshConversations);
    return () => {
      socket.off("message.created", refreshConversations);
      socket.off("bid.accepted", refreshConversations);
    };
  }, [socket, queryClient]);

  const otherUserIds = useMemo(
    () =>
      conversationsResult?.success && currentUser
        ? conversationsResult.data.data
            .map(
              (c) => c.participants.find((p) => p.userId !== currentUser.id)?.userId,
            )
            .filter((id): id is string => Boolean(id))
        : [],
    [conversationsResult, currentUser],
  );
  const { isOnline } = usePresence(otherUserIds);

  const conversations = useMemo(() => {
    if (!conversationsResult?.success || !currentUser) return [];

    const normalizedSearch = search.trim().toLowerCase();
    return conversationsResult.data.data.filter((conversation) => {
      if (!normalizedSearch) return true;

      const name = participantName(conversation, currentUser.id);
      const lastMessage = conversation.messages[0];
      const lastMessageText =
        lastMessage?.content || lastMessage?.attachments?.[0]?.name || "";
      const requestTitle = conversation.serviceRequest?.title ?? "";

      return [name, lastMessageText, requestTitle].some((value) =>
        value.toLowerCase().includes(normalizedSearch),
      );
    });
  }, [conversationsResult, currentUser, search]);

  const loadError =
    isMeError ||
    areConversationsError ||
    (meResult && !meResult.success) ||
    (conversationsResult && !conversationsResult.success);

  return (
    <main className="min-h-0 w-full flex-1 bg-background md:p-4">
      <div className="flex h-dvh min-h-0 overflow-hidden bg-card md:h-[calc(100dvh-2rem)] md:min-h-128 md:rounded-3xl md:border md:border-border">
        <aside
          className={`w-full shrink-0 flex-col border-e border-border md:flex md:w-96 ${
            activeChatId ? "hidden" : "flex"
          }`}
        >
          <div className="border-b border-border p-5">
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft size={14} aria-hidden />
              Back
            </button>
            <h1 className="mt-6 flex items-center gap-3 font-display text-3xl font-extrabold tracking-[-.04em]">
              Messages
              {unreadTotal > 0 && (
                <span className="rounded-full bg-brand-lime px-2.5 py-0.5 font-sans text-xs font-bold tracking-normal text-brand-ink">
                  {unreadTotal} unread
                </span>
              )}
            </h1>
            <label className="relative mt-4 block">
              <span className="sr-only">Search conversations</span>
              <Search
                size={16}
                className="pointer-events-none absolute inset-s-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                placeholder="Search conversations"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-11 w-full rounded-full border border-border bg-background ps-10 pe-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
            </label>
          </div>

          <div className="flex-1 divide-y divide-border overflow-y-auto">
            {(isMeLoading || areConversationsLoading) && (
              <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
                <Loader2 size={16} className="animate-spin" />
                Loading conversations…
              </div>
            )}

            {loadError && (
              <p className="p-6 text-center text-sm font-medium text-destructive">
                Couldn&apos;t load conversations. Please try again.
              </p>
            )}

            {!loadError &&
              !isMeLoading &&
              !areConversationsLoading &&
              conversations.length === 0 && (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {search.trim()
                    ? `No conversations match “${search.trim()}”.`
                    : "No conversations yet."}
                </p>
              )}

            {currentUser &&
              conversations.map((conversation) => {
                const name = participantName(conversation, currentUser.id);
                const other = conversation.participants.find(
                  (p) => p.userId !== currentUser.id,
                );
                const lastMessage = conversation.messages[0];
                const isActive = conversation.id === activeChatId;
                const unread = conversation.unreadCount;
                const hasUnread = unread > 0 || conversation.markedUnread;
                const pinned = Boolean(conversation.pinnedAt);

                return (
                  <div key={conversation.id} className="relative">
                    <Link
                      href={`/chats/m/${conversation.id}`}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-3 py-4 ps-5 pe-14 transition-colors hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                        isActive ? "bg-brand-lime/15" : ""
                      }`}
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
                        <div className="flex items-baseline justify-between gap-2">
                          <p
                            className={`flex min-w-0 items-center gap-1.5 font-heading ${
                              hasUnread ? "font-bold" : "font-semibold"
                            }`}
                          >
                            <span className="truncate">{name}</span>
                            {pinned && (
                              <Pin
                                className="size-3 shrink-0 text-primary"
                                aria-label="Pinned"
                              />
                            )}
                          </p>
                          <span className="shrink-0 text-xs font-medium text-muted-foreground">
                            {formatTimestamp(
                              lastMessage?.createdAt ?? conversation.updatedAt,
                            )}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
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
                      className="absolute inset-e-2 top-1/2 size-9 -translate-y-1/2"
                    />
                  </div>
                );
              })}
          </div>
        </aside>

        <section
          className={`min-w-0 flex-1 flex-col ${
            activeChatId ? "flex" : "hidden md:flex"
          }`}
        >
          {activeChatId && (
            <Link
              href="/chats"
              className="flex min-h-12 items-center gap-1.5 border-b border-border px-4 text-sm font-semibold md:hidden"
            >
              <ChevronLeft size={16} aria-hidden />
              Messages
            </Link>
          )}

          {children}
        </section>
      </div>
    </main>
  );
}