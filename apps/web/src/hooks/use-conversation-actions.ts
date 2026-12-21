"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useSocket } from "@/context/socket-context";
import {
  clearConversation,
  getUnreadCount,
  markConversationAsRead,
  markConversationAsUnread,
  pinConversation,
  unpinConversation,
} from "@/mutations/coversations";

export type ConversationAction =
  | "pin"
  | "unpin"
  | "read"
  | "unread"
  | "clear";

const HANDLERS = {
  pin: pinConversation,
  unpin: unpinConversation,
  read: markConversationAsRead,
  unread: markConversationAsUnread,
  clear: clearConversation,
} as const;

const SUCCESS: Record<ConversationAction, string> = {
  pin: "Chat pinned.",
  unpin: "Chat unpinned.",
  read: "Marked as read.",
  unread: "Marked as unread.",
  clear: "Chat deleted.",
};

export function useUnreadCount() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return;
    const refresh = () =>
      void queryClient.invalidateQueries({
        queryKey: ["conversations-unread-count"],
      });

    socket.on("message.created", refresh);
    socket.on("bid.accepted", refresh);
    return () => {
      socket.off("message.created", refresh);
      socket.off("bid.accepted", refresh);
    };
  }, [socket, queryClient]);

  return useQuery({
    queryKey: ["conversations-unread-count"],
    queryFn: getUnreadCount,
    select: (result) => (result.success ? result.data.count : 0),
  });
}

export function useConversationActions() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: ConversationAction }) =>
      HANDLERS[action](id),
    onSuccess: (result, { action }) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Something went wrong.");
        return;
      }
      toast.success(SUCCESS[action]);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      void queryClient.invalidateQueries({
        queryKey: ["conversations-unread-count"],
      });
      void queryClient.invalidateQueries({ queryKey: ["conversation-route"] });
      if (action === "clear") {
        void queryClient.invalidateQueries({ queryKey: ["messages"] });
      }
    },
    onError: () => toast.error("Something went wrong."),
  });

  const run = (
    id: string,
    action: ConversationAction,
    onDone?: () => void,
  ) =>
    mutation.mutate(
      { id, action },
      { onSuccess: (result) => result.success && onDone?.() },
    );

  return { run, isPending: mutation.isPending };
}