"use client";

import React, {
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock3,
  Download,
  EllipsisVertical,
  FileText,
  Loader2,
  Plus,
  SendHorizontal,
  X,
  RefreshCw,
  ZoomIn,
  Mail,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";

import { useConversationActions } from "@/hooks/use-conversation-actions";
import {
  DeleteChatDialog,
  MenuItem,
} from "@/components/chat/conversation-menu";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { useSocket } from "@/context/socket-context";
import { GetMeQuery } from "@/mutations/auth";

import {
  getConversationById,
  getMessages,
  getOrCreateDirectConversation,
  markConversationAsRead,
  sendMessage,
  type ConversationMessage,
} from "@/mutations/coversations";
import { UserAvatar } from "@/components/shared/user-avatar";

const EASE = [0.22, 1, 0.36, 1] as const;

const MESSAGE_PAGE_SIZE = 30;
const TYPING_STOP_DELAY_MS = 2000;
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

type OptimisticMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  attachments: Array<{
    id: string;
    name: string;
    url: string;
    mimeType: string;
  }>;
  optimistic: true;
  failed?: boolean;
  files: File[];
};

type DisplayMessage = ConversationMessage & {
  optimistic?: boolean;
  failed?: boolean;
  files?: File[];
};

type LocalAttachment = {
  id: string;
  file: File;
  preview: string;
};

type SelectedImage = {
  url: string;
  name: string;
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function mergeMessages(
  current: ConversationMessage[],
  incoming: ConversationMessage[],
) {
  const messagesById = new Map(
    [...current, ...incoming].map((message) => [message.id, message]),
  );

  return [...messagesById.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

function messageStatus(message: ConversationMessage) {
  if (message.readAt) return "Read";
  if (message.deliveredAt) return "Delivered";
  return "Sent";
}

function createTemporaryId() {
  return `temp-${crypto.randomUUID()}`;
}

function isImage(mimeType: string) {
  return mimeType.startsWith("image/");
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MessageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: routeId } = use(params);

  const router = useRouter();
  const queryClient = useQueryClient();

  const { socket, connected } = useSocket();

  const [liveMessages, setLiveMessages] = useState<DisplayMessage[]>([]);

  const [optimisticMessages, setOptimisticMessages] = useState<
    OptimisticMessage[]
  >([]);

  const [messageStatuses, setMessageStatuses] = useState<
    Record<
      string,
      {
        deliveredAt?: string;
        readAt?: string;
      }
    >
  >({});

  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const [draft, setDraft] = useState("");

  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);

  const [isAttachmentPreviewOpen, setIsAttachmentPreviewOpen] = useState(false);

  const [sendError, setSendError] = useState<string | null>(null);

  const [typingUserIds, setTypingUserIds] = useState<Set<string>>(new Set());

  const [participantOnline, setParticipantOnline] = useState(false);

  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(
    null,
  );

  const [isPageActive, setIsPageActive] = useState(false);

  const [isLatestIncomingVisible, setIsLatestIncomingVisible] = useState(false);

  const [isSending, setIsSending] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollAnchorRef = useRef<HTMLDivElement>(null);
  const latestIncomingRef = useRef<HTMLDivElement>(null);

  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const previousLastMessageIdRef = useRef<string | undefined>(undefined);

  const settledIdsRef = useRef<Set<string>>(new Set());
  const [settledIds, setSettledIds] = useState<Set<string>>(new Set());

  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const optimisticRef = useRef<Map<string, string>>(new Map());
  const [optimisticMatches, setOptimisticMatches] = useState<
    Map<string, string>
  >(new Map());

  const objectUrlsRef = useRef<Set<string>>(new Set());

  // --------------------------------------------------
  // AUTH
  // --------------------------------------------------

  const { data: meResult } = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
  });

  const currentUserId = meResult?.success ? meResult.data.id : undefined;

  // --------------------------------------------------
  // CONVERSATION
  // --------------------------------------------------

  const {
    data: conversation,
    isLoading: isConversationLoading,
    isError: isConversationError,
  } = useQuery({
    queryKey: ["conversation-route", routeId],
    queryFn: async () => {
      const existing = await getConversationById(routeId);

      if (existing.success) return existing.data;

      const created = await getOrCreateDirectConversation(routeId);

      if (!created.success) {
        throw new Error(
          created.errors.form?.[0] ?? "Couldn't open this conversation.",
        );
      }

      return created.data;
    },
  });

  const conversationId = conversation?.id;

  const otherParticipant = conversation?.participants.find(
    (participant) => participant.userId !== currentUserId,
  );

  const { run, isPending: isActionPending } = useConversationActions();
  const [showDeleteChat, setShowDeleteChat] = useState(false);
  const isPinned = Boolean(conversation?.pinnedAt);

  useEffect(() => {
    if (!conversationId || conversationId === routeId) return;

    router.replace(`/chats/m/${conversationId}`);

    void queryClient.invalidateQueries({
      queryKey: ["conversations"],
    });
  }, [conversationId, queryClient, routeId, router]);

  // --------------------------------------------------
  // MESSAGES
  // --------------------------------------------------

  const {
    data: messagePages,
    isLoading: areMessagesLoading,
    isError: areMessagesError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["messages", conversationId],

    queryFn: ({ pageParam }) =>
      getMessages(conversationId!, {
        limit: MESSAGE_PAGE_SIZE,
        cursor: pageParam,
      }),

    initialPageParam: undefined as string | undefined,

    getNextPageParam: (lastPage) => {
      if (!lastPage.success || lastPage.data.length < MESSAGE_PAGE_SIZE) {
        return undefined;
      }

      return lastPage.data.at(-1)?.id;
    },

    enabled: Boolean(conversationId),
  });

  const messagesResultFailed = messagePages?.pages.some(
    (page) => !page.success,
  );

  const messages = useMemo<DisplayMessage[]>(() => {
    const fetched =
      messagePages?.pages.flatMap((page) => (page.success ? page.data : [])) ??
      [];

    const merged = mergeMessages(
      fetched.map((message) => ({
        ...message,
        ...messageStatuses[message.id],
      })),
      liveMessages.map((message) => ({
        ...message,
        ...messageStatuses[message.id],
      })),
    );

    const existingIds = new Set(merged.map((message) => message.id));

    const pending = optimisticMessages
      .filter(
        (message) =>
          !existingIds.has(message.id) &&
          !existingIds.has(optimisticMatches.get(message.id) ?? ""),
      )
      .map((message) => ({
        ...message,
      })) as DisplayMessage[];

    return [...merged, ...pending].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }, [
    messagePages,
    liveMessages,
    messageStatuses,
    optimisticMessages,
    optimisticMatches,
  ]);

  // --------------------------------------------------
  // CLEANUP ON CONVERSATION CHANGE
  // --------------------------------------------------

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLiveMessages([]);
      setOptimisticMessages([]);
      setMessageStatuses({});
      setTypingUserIds(new Set());
      setAttachments([]);
      setIsAttachmentPreviewOpen(false);

      previousLastMessageIdRef.current = undefined;
      settledIdsRef.current = new Set();
      setSettledIds(new Set());

      optimisticRef.current.clear();
      setOptimisticMatches(new Map());
    }, 0);

    return () => window.clearTimeout(timer);
  }, [conversationId]);

  // --------------------------------------------------
  // OBJECT URL CLEANUP
  // --------------------------------------------------

  useEffect(() => {
    const objectUrls = objectUrlsRef.current;
    return () => {
      objectUrls.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      objectUrls.clear();
    };
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((current) => {
      const attachment = current.find((item) => item.id === id);

      if (attachment) {
        URL.revokeObjectURL(attachment.preview);
        objectUrlsRef.current.delete(attachment.preview);
      }

      const next = current.filter((item) => item.id !== id);
      if (next.length === 0) setIsAttachmentPreviewOpen(false);
      return next;
    });
  }, []);

  

  // --------------------------------------------------
  // PAGE VISIBILITY
  // --------------------------------------------------

  useEffect(() => {
    const updateActivity = () => {
      setIsPageActive(
        document.visibilityState === "visible" && document.hasFocus(),
      );
    };

    updateActivity();

    document.addEventListener("visibilitychange", updateActivity);

    window.addEventListener("focus", updateActivity);
    window.addEventListener("blur", updateActivity);

    return () => {
      document.removeEventListener("visibilitychange", updateActivity);

      window.removeEventListener("focus", updateActivity);
      window.removeEventListener("blur", updateActivity);
    };
  }, []);

  // --------------------------------------------------
  // SOCKET: MESSAGE EVENTS
  // --------------------------------------------------

  useEffect(() => {
    if (!socket || !conversationId) return;

    const onMessageCreated = (message: ConversationMessage) => {
      if (message.conversationId !== conversationId) return;

      setLiveMessages((current) => mergeMessages(current, [message]));

      // If this is the acknowledgement of our optimistic message,
      // remove the temporary entry.
      setOptimisticMessages((current) => {
        const matched = current.find(
          (item) =>
            item.senderId === message.senderId &&
            item.content === message.content &&
            Math.abs(
              new Date(item.createdAt).getTime() -
                new Date(message.createdAt).getTime(),
            ) < 15000,
        );

        if (!matched) return current;

        optimisticRef.current.delete(matched.id);
        setOptimisticMatches(new Map(optimisticRef.current));

        return current.filter((item) => item.id !== matched.id);
      });

      void queryClient.invalidateQueries({
        queryKey: ["conversations"],
      });
    };

    const onMessageStatus = (event: {
      conversationId: string;
      messageIds: string[];
      status: "DELIVERED" | "READ";
      occurredAt: string;
    }) => {
      if (event.conversationId !== conversationId) return;

      setMessageStatuses((current) => {
        const next = { ...current };

        event.messageIds.forEach((messageId) => {
          next[messageId] = {
            ...next[messageId],
            ...(event.status === "READ"
              ? {
                  deliveredAt: event.occurredAt,
                  readAt: event.occurredAt,
                }
              : {
                  deliveredAt: event.occurredAt,
                }),
          };
        });

        return next;
      });
    };

    socket.on("message.created", onMessageCreated);
    socket.on("message.status", onMessageStatus);

    return () => {
      socket.off("message.created", onMessageCreated);
      socket.off("message.status", onMessageStatus);
    };
  }, [socket, conversationId, queryClient]);

  // --------------------------------------------------
  // READ RECEIPTS
  // --------------------------------------------------

  const latestIncomingMessageId = useMemo(
    () =>
      [...messages]
        .reverse()
        .find(
          (message) =>
            message.senderId !== currentUserId && !message.optimistic,
        )?.id,
    [messages, currentUserId],
  );

  useEffect(() => {
    const element = latestIncomingRef.current;
    const container = scrollContainerRef.current;

    if (!element || !container || !isPageActive || !latestIncomingMessageId) {
      setIsLatestIncomingVisible(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsLatestIncomingVisible(
          entry.isIntersecting && entry.intersectionRatio >= 0.6,
        );
      },
      {
        root: container,
        threshold: 0.6,
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [latestIncomingMessageId, isPageActive, messages.length]);

  useEffect(() => {
    if (
      !latestIncomingMessageId ||
      !currentUserId ||
      !conversationId ||
      !isPageActive ||
      !isLatestIncomingVisible
    ) {
      return;
    }

    void markConversationAsRead(conversationId).then((result) => {
      if (result.success) {
        void queryClient.invalidateQueries({
          queryKey: ["conversations"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["conversations-unread-count"],
        });
      }
    });
  }, [
    conversationId,
    currentUserId,
    latestIncomingMessageId,
    isPageActive,
    isLatestIncomingVisible,
    queryClient,
  ]);

  // --------------------------------------------------
  // HISTORY / ANIMATIONS
  // --------------------------------------------------

  useEffect(() => {
    if (areMessagesLoading || !conversationId) return;

    messages.forEach((message) => {
      settledIdsRef.current.add(message.id);
    });
    const timer = window.setTimeout(
      () => setSettledIds(new Set(settledIdsRef.current)),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [messages, areMessagesLoading, conversationId]);

  const latestMessageId = messages.at(-1)?.id;

  useEffect(() => {
    if (!latestMessageId) return;

    if (previousLastMessageIdRef.current !== latestMessageId) {
      scrollAnchorRef.current?.scrollIntoView({
        block: "end",
        behavior: "smooth",
      });

      previousLastMessageIdRef.current = latestMessageId;
    }
  }, [latestMessageId]);

  // --------------------------------------------------
  // SOCKET: JOIN / LEAVE
  // --------------------------------------------------

  useEffect(() => {
    if (!socket || !conversationId) return;

    socket.emit("conversation:join", { conversationId });

    return () => {
      socket.emit("conversation:leave", { conversationId });
    };
  }, [socket, conversationId]);

  // --------------------------------------------------
  // TYPING INDICATOR
  // --------------------------------------------------

  const isOtherTyping = typingUserIds.size > 0;

  useEffect(() => {
    if (isOtherTyping) {
      scrollAnchorRef.current?.scrollIntoView({
        block: "end",
        behavior: "smooth",
      });
    }
  }, [isOtherTyping]);

  useEffect(() => {
    if (!socket || !conversationId || !currentUserId) return;

    const onTyping = (event: { conversationId: string; userId: string }) => {
      if (
        event.conversationId !== conversationId ||
        event.userId === currentUserId
      ) {
        return;
      }

      setTypingUserIds((current) => new Set(current).add(event.userId));

      const timers = typingTimersRef.current;
      const existing = timers.get(event.userId);

      if (existing) clearTimeout(existing);

      timers.set(
        event.userId,
        setTimeout(() => {
          setTypingUserIds((current) => {
            const next = new Set(current);
            next.delete(event.userId);
            return next;
          });

          timers.delete(event.userId);
        }, 4000),
      );
    };

    const onStopTyping = (event: {
      conversationId: string;
      userId: string;
    }) => {
      if (event.conversationId !== conversationId) return;

      const pending = typingTimersRef.current.get(event.userId);

      if (pending) clearTimeout(pending);

      typingTimersRef.current.delete(event.userId);

      setTypingUserIds((current) => {
        const next = new Set(current);
        next.delete(event.userId);
        return next;
      });
    };

    socket.on("typing", onTyping);
    socket.on("stopTyping", onStopTyping);

    const timers = typingTimersRef.current;

    return () => {
      socket.off("typing", onTyping);
      socket.off("stopTyping", onStopTyping);

      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, [socket, conversationId, currentUserId]);

  // --------------------------------------------------
  // PRESENCE
  // --------------------------------------------------

  useEffect(() => {
    if (!socket || !otherParticipant) return;

    const targetUserId = otherParticipant.userId;

    socket
      .timeout(5000)
      .emit(
        "presence:check",
        { targetUserId },
        (error: Error | null, result?: { isOnline: boolean }) => {
          if (!error && result) {
            setParticipantOnline(result.isOnline);
          }
        },
      );

    const onPresenceChanged = (event: {
      userId: string;
      isOnline: boolean;
    }) => {
      if (event.userId === targetUserId) {
        setParticipantOnline(event.isOnline);
      }
    };

    socket.on("presence.changed", onPresenceChanged);

    return () => {
      socket.off("presence.changed", onPresenceChanged);
    };
  }, [socket, otherParticipant]);

  // --------------------------------------------------
  // TYPING INPUT
  // --------------------------------------------------

  const handleTyping = (event: React.ChangeEvent<HTMLInputElement>) => {
    setDraft(event.target.value);

    if (!socket || !conversationId) return;

    if (!typingRef.current) {
      socket.emit("typing", { conversationId });
    } else {
      clearTimeout(typingRef.current);
    }

    typingRef.current = setTimeout(() => {
      socket.emit("stopTyping", { conversationId });
      typingRef.current = null;
    }, TYPING_STOP_DELAY_MS);
  };

  useEffect(() => {
    return () => {
      if (typingRef.current) {
        clearTimeout(typingRef.current);
      }

      typingRef.current = null;
    };
  }, [conversationId]);

  // --------------------------------------------------
  // ATTACHMENTS
  // --------------------------------------------------

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);

    const availableSlots = MAX_ATTACHMENTS - attachments.length;

    const validFiles = selected.filter(
      (file) => file.size <= MAX_ATTACHMENT_BYTES,
    );

    const accepted = validFiles.slice(0, availableSlots);

    if (validFiles.length !== selected.length) {
      setSendError("Each attachment must be 5 MB or smaller.");
    } else if (accepted.length !== validFiles.length) {
      setSendError(`You can attach up to ${MAX_ATTACHMENTS} files.`);
    } else {
      setSendError(null);
    }

    const newAttachments = accepted.map((file) => {
      const preview = URL.createObjectURL(file);

      objectUrlsRef.current.add(preview);

      return {
        id: createTemporaryId(),
        file,
        preview,
      };
    });

    setAttachments((current) => [...current, ...newAttachments]);

    if (newAttachments.length > 0) {
      setIsAttachmentPreviewOpen(true);
    }

    event.target.value = "";
  };

  // --------------------------------------------------
  // SEND MESSAGE
  // --------------------------------------------------

  const handleSend = async () => {
    const content = draft.trim();

    if (
      (!content && attachments.length === 0) ||
      isSending ||
      !conversationId ||
      !currentUserId
    ) {
      return;
    }

    setIsSending(true);
    setSendError(null);

    const files = attachments.map((item) => item.file);

    const temporaryId = createTemporaryId();
    const createdAt = new Date().toISOString();

    const optimisticMessage: OptimisticMessage = {
      id: temporaryId,
      conversationId,
      senderId: currentUserId,
      content,
      createdAt,
      attachments: attachments.map((item) => ({
        id: item.id,
        name: item.file.name,
        url: item.preview,
        mimeType: item.file.type,
      })),
      optimistic: true,
      files,
    };

    // Immediately display the message.
    setOptimisticMessages((current) => [...current, optimisticMessage]);

    // Clear composer immediately.
    setDraft("");
    setAttachments([]);
    setIsAttachmentPreviewOpen(false);

    if (typingRef.current) {
      clearTimeout(typingRef.current);
      typingRef.current = null;
    }

    socket?.emit("stopTyping", { conversationId });

    try {
      const result = await sendMessage(conversationId, content, files);

      if (result.success) {
        optimisticRef.current.set(temporaryId, result.data.id);
        setOptimisticMatches(new Map(optimisticRef.current));

        setLiveMessages((current) => mergeMessages(current, [result.data]));

        setOptimisticMessages((current) =>
          current.filter((message) => message.id !== temporaryId),
        );

        optimisticRef.current.delete(temporaryId);
        setOptimisticMatches(new Map(optimisticRef.current));

        void queryClient.invalidateQueries({
          queryKey: ["conversations"],
        });
      } else {
        setOptimisticMessages((current) =>
          current.map((message) =>
            message.id === temporaryId ? { ...message, failed: true } : message,
          ),
        );

        setSendError(result.errors.form?.[0] ?? "Couldn't send message.");
      }
    } catch {
      setOptimisticMessages((current) =>
        current.map((message) =>
          message.id === temporaryId ? { ...message, failed: true } : message,
        ),
      );

      setSendError("Couldn't send message. Please retry.");
    } finally {
      setIsSending(false);
    }
  };

  // --------------------------------------------------
  // RETRY FAILED MESSAGE
  // --------------------------------------------------

  const retryMessage = async (message: OptimisticMessage) => {
    if (!conversationId) return;

    setOptimisticMessages((current) =>
      current.map((item) =>
        item.id === message.id ? { ...item, failed: false } : item,
      ),
    );

    try {
      const result = await sendMessage(
        conversationId,
        message.content,
        message.files,
      );

      if (result.success) {
        setLiveMessages((current) => mergeMessages(current, [result.data]));

        setOptimisticMessages((current) =>
          current.filter((item) => item.id !== message.id),
        );
      } else {
        setOptimisticMessages((current) =>
          current.map((item) =>
            item.id === message.id ? { ...item, failed: true } : item,
          ),
        );
      }
    } catch {
      setOptimisticMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, failed: true } : item,
        ),
      );
    }
  };

  // --------------------------------------------------
  // PAGINATION
  // --------------------------------------------------

  const handleLoadOlder = async () => {
    const container = scrollContainerRef.current;

    const previousHeight = container?.scrollHeight ?? 0;

    await fetchNextPage();

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop += container.scrollHeight - previousHeight;
      }
    });
  };

  // --------------------------------------------------
  // USER INFO
  // --------------------------------------------------

  const participantName = otherParticipant
    ? `${otherParticipant.user.firstName} ${otherParticipant.user.lastName}`
    : (conversation?.serviceRequest?.title ?? "Conversation");

  const hasLoadError =
    isConversationError || areMessagesError || messagesResultFailed;

  const statusText =
    typingUserIds.size > 0
      ? "Typing…"
      : !connected
        ? "Reconnecting…"
        : participantOnline
          ? "Online"
          : "Offline";

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (hasLoadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-7" aria-hidden />
        </span>

        <h2 className="font-display text-2xl font-extrabold tracking-[-.03em]">
          Couldn&apos;t load this conversation
        </h2>

        <p className="max-w-xs text-sm leading-6 text-muted-foreground">
          It may no longer exist, or you may not have access to it.
        </p>
      </div>
    );
  }

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* HEADER */}

        <header className="flex shrink-0 items-center gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
          <div className="relative">
            <UserAvatar user={otherParticipant?.user} />
            {connected && otherParticipant && (
              <span
                className={`absolute bottom-0 inset-e-0 size-3 rounded-full border-2 border-card ${
                  participantOnline ? "bg-primary" : "bg-foreground/30"
                }`}
                aria-hidden
              />
            )}
          </div>

          <div className="flex w-full min-w-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-heading text-lg font-semibold tracking-[-.01em]">
                {participantName}
              </p>

              <p
                className={`text-xs font-medium ${
                  participantOnline && connected
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
              >
                {statusText}
              </p>
            </div>

            <MoreOptionsMenu
              isOpen={showMoreOptions}
              participantName={participantName}
              pinned={isPinned}
              busy={isActionPending}
              onOpenChange={setShowMoreOptions}
              onTogglePin={() =>
                conversationId &&
                run(conversationId, isPinned ? "unpin" : "pin")
              }
              onMarkUnread={() =>
                conversationId &&
                run(conversationId, "unread", () => router.push("/chats"))
              }
              onDelete={() => setShowDeleteChat(true)}
              onCloseChat={() => router.push("/chats")}
            />
          </div>
        </header>

        {/* MESSAGES */}

        <div
          ref={scrollContainerRef}
          className="flex-1 space-y-3 overflow-y-auto bg-background p-4 sm:p-6"
          aria-live="polite"
          aria-relevant="additions"
        >
          {hasNextPage && (
            <div className="flex justify-center pb-2">
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                isDisabled={isFetchingNextPage}
                onPress={() => void handleLoadOlder()}
              >
                {isFetchingNextPage && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                Load older messages
              </Button>
            </div>
          )}

          {(isConversationLoading || areMessagesLoading) && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" />
              Loading messages…
            </div>
          )}

          {!areMessagesLoading && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime/15 text-brand-ink">
                <SendHorizontal size={23} />
              </span>

              <p className="font-semibold">Start a conversation</p>

              <p className="text-sm text-muted-foreground">
                Send a message to get things going.
              </p>
            </div>
          )}

          {messages.map((message) => {
            const isMine = message.senderId === currentUserId;

            const isNew = !settledIds.has(message.id) && !message.optimistic;

            const status = message.optimistic
              ? "Sending"
              : message.failed
                ? "Failed"
                : messageStatus(message);

            return (
              <div
                key={message.id}
                ref={
                  message.id === latestIncomingMessageId
                    ? latestIncomingRef
                    : undefined
                }
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`flex max-w-[88%] flex-col sm:max-w-[70%] ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <motion.div
                    initial={
                      isNew
                        ? {
                            opacity: 0,
                            y: 12,
                            scale: 0.94,
                          }
                        : false
                    }
                    animate={{
                      opacity: message.failed ? 0.75 : 1,
                      y: 0,
                      scale: 1,
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 28,
                    }}
                    style={{
                      transformOrigin: isMine ? "100% 100%" : "0% 100%",
                    }}
                    className={`relative min-w-20 space-y-2 rounded-3xl px-3.5 py-2.5 text-sm leading-6 shadow-sm ${
                      isMine
                        ? "rounded-ee-md bg-brand-ink text-white"
                        : "rounded-es-md border border-border bg-card text-foreground"
                    }`}
                  >
                    {/* ATTACHMENTS */}

                    {message.attachments?.map((attachment) => {
                      if (isImage(attachment.mimeType)) {
                        return (
                          <button
                            key={attachment.id}
                            type="button"
                            onClick={() =>
                              setSelectedImage({
                                url: attachment.url,
                                name: attachment.name,
                              })
                            }
                            className="group relative block max-w-full cursor-zoom-in overflow-hidden rounded-2xl"
                          >
                            <Image
                              src={attachment.url}
                              alt={attachment.name}
                              width={320}
                              height={240}
                              className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />

                            <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/10 group-hover:opacity-100">
                              <ZoomIn size={26} />
                            </span>
                          </button>
                        );
                      }

                      return (
                        <a
                          key={attachment.id}
                          href={attachment.url}
                          download={attachment.name}
                          className={`flex items-center gap-3 rounded-2xl p-3 ${
                            isMine ? "bg-white/10" : "bg-muted"
                          }`}
                        >
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-brand-ink">
                            <FileText size={20} />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">
                              {attachment.name}
                            </span>
                            <span className="block text-xs opacity-70">
                              Attachment
                            </span>
                          </span>

                          <Download size={17} />
                        </a>
                      );
                    })}

                    {/* MESSAGE CONTENT */}

                    {message.content && (
                      <p className="whitespace-pre-wrap wrap-break-words">
                        {message.content}
                      </p>
                    )}

                    {/* OPTIMISTIC LOCAL FILES */}

                    {message.optimistic &&
                      message.files?.length === 0 &&
                      message.content === "" && (
                        <p className="text-xs opacity-70">
                          Preparing attachment…
                        </p>
                      )}
                  </motion.div>

                  {/* MESSAGE META */}

                  <div className="mt-1 flex items-center gap-1.5 px-1 text-[11px] font-medium text-muted-foreground">
                    <span>{formatTime(message.createdAt)}</span>

                    {isMine && (
                      <>
                        {message.failed ? (
                          <AlertCircle size={14} className="text-destructive" />
                        ) : message.optimistic ? (
                          <Clock3 size={13} />
                        ) : status === "Sent" ? (
                          <Check size={15} strokeWidth={2.5} />
                        ) : (
                          <CheckCheck
                            size={15}
                            strokeWidth={2.5}
                            className={status === "Read" ? "text-sky-500" : ""}
                          />
                        )}

                        <span
                          className={
                            status === "Read"
                              ? "text-sky-500"
                              : message.failed
                                ? "text-destructive"
                                : ""
                          }
                        >
                          {status}
                        </span>

                        {message.failed && (
                          <button
                            type="button"
                            className="ml-1 inline-flex items-center gap-1 text-destructive hover:underline"
                            onClick={() => {
                              const optimistic = optimisticMessages.find(
                                (item) => item.id === message.id,
                              );

                              if (optimistic) {
                                void retryMessage(optimistic);
                              }
                            }}
                          >
                            <RefreshCw size={12} />
                            Retry
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* TYPING INDICATOR */}

          <AnimatePresence>
            {typingUserIds.size > 0 && (
              <motion.div
                key="typing"
                initial={{
                  opacity: 0,
                  y: 8,
                  scale: 0.9,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  y: 5,
                  scale: 0.9,
                }}
                transition={{
                  duration: 0.25,
                  ease: EASE,
                }}
                className="flex justify-start"
              >
                <div className="flex items-center gap-1 rounded-3xl rounded-es-md border border-border bg-card px-4 py-3">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="size-2 rounded-full bg-muted-foreground"
                      animate={{
                        opacity: [0.3, 1, 0.3],
                        scale: [0.8, 1.15, 0.8],
                      }}
                      transition={{
                        duration: 1.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: dot * 0.15,
                      }}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={scrollAnchorRef} />
        </div>

        {/* COMPOSER */}

        <form
          className="shrink-0 border-t border-border bg-card p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSend();
          }}
        >
          {sendError && (
            <p
              className="mb-2 px-1 text-xs font-medium text-destructive"
              role="alert"
            >
              {sendError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
              className="hidden"
              onChange={handleFiles}
              aria-label="Attach files"
            />

            <Button
              type="button"
              size="icon"
              variant="outline"
              className="shrink-0 rounded-full"
              aria-label="Attach files"
              isDisabled={attachments.length >= MAX_ATTACHMENTS || isSending}
              onPress={() => fileInputRef.current?.click()}
            >
              <Plus size={19} />
            </Button>

            <input
              type="text"
              aria-label="Message"
              placeholder="Write a message"
              value={draft}
              maxLength={5000}
              onChange={handleTyping}
              className="h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
            />

            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              className="size-11 shrink-0 rounded-full bg-brand-lime text-brand-ink shadow-sm transition-transform hover:scale-105 hover:bg-brand-lime/80 active:scale-95"
              isDisabled={
                (!draft.trim() && attachments.length === 0) || isSending
              }
            >
              <SendHorizontal size={19} />
            </Button>
          </div>
        </form>

        {/* FULL SCREEN IMAGE VIEWER */}

        <AnimatePresence>
          {selectedImage && (
            <motion.div
              key="image-viewer"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedImage(null)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setSelectedImage(null);
                }
              }}
            >
              <button
                type="button"
                aria-label="Close image viewer"
                className="absolute right-5 top-5 z-10 flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                onClick={() => setSelectedImage(null)}
              >
                <X size={22} />
              </button>

              <p className="absolute left-5 top-6 max-w-[70%] truncate text-sm text-white/80">
                {selectedImage.name}
              </p>

              <motion.img
                src={selectedImage.url}
                alt={selectedImage.name}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                className="max-h-[90vh] max-w-full select-none object-contain"
                onClick={(event) => event.stopPropagation()}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* FULL SCREEN ATTACHMENT COMPOSER */}

        <AnimatePresence>
          {isAttachmentPreviewOpen && (
            <motion.div
              key="attachment-composer"
              className="fixed inset-0 z-90 flex flex-col bg-background"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{
                duration: 0.25,
                ease: EASE,
              }}
            >
              {/* TOP BAR */}

              <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Close attachment preview"
                    onClick={() => setIsAttachmentPreviewOpen(false)}
                    className="flex size-10 items-center justify-center rounded-full hover:bg-muted"
                  >
                    <X size={21} />
                  </button>

                  <div>
                    <p className="font-semibold">Preview attachments</p>
                    <p className="text-xs text-muted-foreground">
                      {attachments.length} of {MAX_ATTACHMENTS} files
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  onPress={() => fileInputRef.current?.click()}
                  isDisabled={attachments.length >= MAX_ATTACHMENTS}
                >
                  <Plus size={20} />
                </Button>
              </header>

              {/* PREVIEW CONTENT */}

              {/* PREVIEW CONTENT */}

              <div className="flex flex-1 overflow-y-auto bg-muted/40 p-4 sm:p-8">
                <div className="m-auto w-full max-w-4xl">
                  {attachments.length === 1 ? (
                    <PreviewTile
                      attachment={attachments[0]}
                      large
                      onOpen={() =>
                        setSelectedImage({
                          url: attachments[0].preview,
                          name: attachments[0].file.name,
                        })
                      }
                      onRemove={() => {
                        removeAttachment(attachments[0].id);
                        setIsAttachmentPreviewOpen(false);
                      }}
                    />
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {attachments.map((attachment) => (
                        <PreviewTile
                          key={attachment.id}
                          attachment={attachment}
                          large={false}
                          onOpen={() =>
                            setSelectedImage({
                              url: attachment.preview,
                              name: attachment.file.name,
                            })
                          }
                          onRemove={() => removeAttachment(attachment.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* CAPTION AND SEND */}

              <div className="shrink-0 border-t border-border bg-card p-4 sm:p-5">
                <div className="mx-auto flex max-w-3xl items-center gap-3">
                  <input
                    type="text"
                    value={draft}
                    maxLength={5000}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Add a caption..."
                    className="h-12 min-w-0 flex-1 rounded-full border border-border bg-background px-5 text-sm outline-none focus:border-primary"
                  />

                  <Button
                    type="button"
                    size="icon"
                    aria-label="Send attachments"
                    className="size-12 shrink-0 rounded-full bg-brand-lime text-brand-ink hover:bg-brand-lime/80"
                    isDisabled={
                      (!draft.trim() && attachments.length === 0) || isSending
                    }
                    onPress={() => void handleSend()}
                  >
                    <SendHorizontal size={20} />
                  </Button>
                </div>

                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Maximum 5 attachments · 5 MB per file
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <DeleteChatDialog
          isOpen={showDeleteChat}
          onOpenChange={setShowDeleteChat}
          isPending={isActionPending}
          onConfirm={() =>
            conversationId &&
            run(conversationId, "clear", () => {
              setShowDeleteChat(false);
              router.push("/chats");
            })
          }
        />
      </div>
    </MotionConfig>
  );
}

// --------------------------------------------------
// MORE OPTIONS MENU
// --------------------------------------------------
const MoreOptionsMenu = ({
  isOpen,
  participantName,
  pinned,
  busy,
  onOpenChange,
  onTogglePin,
  onMarkUnread,
  onDelete,
  onCloseChat,
}: {
  isOpen: boolean;
  participantName: string;
  pinned: boolean;
  busy: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onTogglePin: () => void;
  onMarkUnread: () => void;
  onDelete: () => void;
  onCloseChat: () => void;
}) => {
  const close = (fn: () => void) => () => {
    onOpenChange(false);
    fn();
  };

  return (
    <PopoverTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="More conversation options"
        aria-expanded={isOpen}
        className="rounded-full"
      >
        <EllipsisVertical className="size-5" />
      </Button>

      <Popover
        placement="bottom end"
        offset={8}
        className="w-64 gap-0 overflow-hidden rounded-3xl border border-border bg-card p-0"
      >
        <div className="border-b border-border px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
            Conversation
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold">
            {participantName}
          </p>
        </div>

        <div className="p-1.5">
          <MenuItem
            icon={pinned ? PinOff : Pin}
            label={pinned ? "Unpin chat" : "Pin chat"}
            description={
              pinned ? "Remove from the top" : "Keep at the top (max 3)"
            }
            isDisabled={busy}
            onPress={close(onTogglePin)}
          />
          <MenuItem
            icon={Mail}
            label="Mark as unread"
            description="Flag it and go back to the inbox"
            isDisabled={busy}
            onPress={close(onMarkUnread)}
          />
          <MenuItem
            icon={X}
            label="Close chat"
            description="Return to all conversations"
            onPress={close(onCloseChat)}
          />
          <MenuItem
            icon={Trash2}
            label="Delete chat"
            description="Remove it from your inbox"
            destructive
            onPress={close(onDelete)}
          />
        </div>
      </Popover>
    </PopoverTrigger>
  );
};

function PreviewTile({
  attachment,
  large,
  onOpen,
  onRemove,
}: {
  attachment: LocalAttachment;
  large: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const image = isImage(attachment.file.type);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-border bg-muted ${
        large ? "mx-auto w-fit max-w-full" : "aspect-square"
      }`}
    >
      {image ? (
        <button
          type="button"
          onClick={onOpen}
          className={`block cursor-zoom-in ${large ? "" : "size-full"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.preview}
            alt={attachment.file.name}
            className={
              large
                ? "max-h-[65dvh] w-auto max-w-full object-contain"
                : "size-full object-cover"
            }
          />
        </button>
      ) : (
        <div
          className={`flex flex-col items-center justify-center gap-3 p-6 ${
            large ? "min-h-64 min-w-64" : "size-full"
          }`}
        >
          <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-lime/20 text-brand-ink">
            <FileText size={30} />
          </span>
          <div className="w-full text-center">
            <p className="max-w-56 truncate text-sm font-semibold">
              {attachment.file.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatFileSize(attachment.file.size)}
            </p>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-label={`Remove ${attachment.file.name}`}
        onClick={onRemove}
        className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-destructive"
      >
        <X size={16} />
      </button>
    </div>
  );
}