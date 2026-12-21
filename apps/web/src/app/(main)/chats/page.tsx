import { MessageSquare } from "lucide-react";

export default function ChatsPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
        <MessageSquare className="size-7" strokeWidth={1.75} aria-hidden />
      </span>
      <div>
        <h2 className="font-display text-3xl font-extrabold tracking-[-.03em]">
          Pick a conversation
        </h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
          Choose a chat from the list to read and reply to messages.
        </p>
      </div>
    </div>
  );
}
