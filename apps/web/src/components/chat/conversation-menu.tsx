"use client";

import { useState } from "react";
import {
  EllipsisVertical,
  Mail,
  MailOpen,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useConversationActions } from "@/hooks/use-conversation-actions";

export function MenuItem({
  icon: Icon,
  label,
  description,
  onPress,
  isDisabled,
  destructive,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  description: string;
  onPress: () => void;
  isDisabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <Button
      variant="ghost"
      onPress={onPress}
      isDisabled={isDisabled}
      className="h-auto w-full justify-start gap-3 rounded-2xl px-2.5 py-2.5 text-start normal-case tracking-normal disabled:opacity-60"
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
          destructive
            ? "bg-danger-soft text-danger-strong"
            : "bg-brand-lime text-brand-ink"
        }`}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-5 text-foreground">
          {label}
        </span>
        <span className="block truncate text-xs font-normal leading-4 text-muted-foreground">
          {description}
        </span>
      </span>
    </Button>
  );
}

export function DeleteChatDialog({
  isOpen,
  onOpenChange,
  onConfirm,
  isPending,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
}) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange}>
      <div>
        <DialogHeader>
          <DialogTitle>Delete this chat?</DialogTitle>
          <DialogDescription>
            This removes the conversation from your inbox. The other person
            keeps their copy, and it comes back if they send a new message.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onPress={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            isDisabled={isPending}
            onPress={onConfirm}
          >
            Delete
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
}

export function ConversationMenu({
  conversationId,
  pinned,
  hasUnread,
  className,
}: {
  conversationId: string;
  pinned: boolean;
  hasUnread: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { run, isPending } = useConversationActions();

  return (
    <>
      <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Conversation options"
          className={`rounded-full ${className ?? ""}`}
        >
          <EllipsisVertical className="size-5" />
        </Button>

        <Popover
          placement="bottom end"
          offset={8}
          className="w-64 overflow-hidden rounded-3xl border border-border bg-card p-1.5"
        >
          <MenuItem
            icon={pinned ? PinOff : Pin}
            label={pinned ? "Unpin chat" : "Pin chat"}
            description={pinned ? "Remove from the top" : "Keep at the top (max 3)"}
            isDisabled={isPending}
            onPress={() => {
              setOpen(false);
              run(conversationId, pinned ? "unpin" : "pin");
            }}
          />
          <MenuItem
            icon={hasUnread ? MailOpen : Mail}
            label={hasUnread ? "Mark as read" : "Mark as unread"}
            description={hasUnread ? "Clear the unread badge" : "Flag to come back to"}
            isDisabled={isPending}
            onPress={() => {
              setOpen(false);
              run(conversationId, hasUnread ? "read" : "unread");
            }}
          />
          <MenuItem
            icon={Trash2}
            label="Delete chat"
            description="Remove it from your inbox"
            destructive
            onPress={() => {
              setOpen(false);
              setConfirmDelete(true);
            }}
          />
        </Popover>
      </PopoverTrigger>

      <DeleteChatDialog
        isOpen={confirmDelete}
        onOpenChange={setConfirmDelete}
        isPending={isPending}
        onConfirm={() =>
          run(conversationId, "clear", () => setConfirmDelete(false))
        }
      />
    </>
  );
}