"use client";

import { toast } from "sonner";
import { motion } from "motion/react";
import {
  BadgeCheck,
  Bell,
  Briefcase,
  HandCoins,
  MessageSquare,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

// The backend enum values are unknown to me, so match on keywords.
export function categoryOf(type = ""): { label: string; icon: LucideIcon } {
  const t = type.toUpperCase();
  if (t.includes("BID")) return { label: "Offer", icon: HandCoins };
  if (t.includes("MESSAGE")) return { label: "Message", icon: MessageSquare };
  if (t.includes("PAYMENT")) return { label: "Payment", icon: Wallet };
  if (t.includes("VERIF")) return { label: "Verification", icon: BadgeCheck };
  if (/JOB|REQUEST|CONTRACT|DISPUTE/.test(t)) {
    return { label: "Job", icon: Briefcase };
  }
  return { label: "Update", icon: Bell };
}

export function showNotificationToast({
  id,
  type,
  title,
  body,
  onView,
}: {
  id?: string;
  type?: string;
  title: string;
  body?: string;
  onView?: () => void;
}) {
  const { label, icon: Icon } = categoryOf(type);

  toast.custom(
    (toastId) => (
      <div
        role="status"
        className="flex w-full max-w-2xl items-center gap-4 rounded-3xl border border-border bg-background p-4 shadow-lg"
      >
        <motion.span
          initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 20 }}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink text-brand-lime"
        >
          <Icon className="size-5" aria-hidden />
        </motion.span>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
            {label}
          </p>
          <p className="mt-0.5 truncate font-heading text-base font-semibold leading-snug tracking-[-.01em] text-foreground">
            {title}
          </p>
          {body && (
            <p className="mt-0.5 line-clamp-2 text-sm leading-5 text-muted-foreground">
              {body}
            </p>
          )}
        </div>

        {onView && (
          <Button
            className="shrink-0"
            onPress={() => {
              toast.dismiss(toastId);
              onView();
            }}
          >
            View
          </Button>
        )}

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => toast.dismiss(toastId)}
          className="-me-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    ),
    { id, duration: 7000 },
  );
}