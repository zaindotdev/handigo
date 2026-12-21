"use client";

import type { ReactNode } from "react";
import { CircleAlert, Inbox, RefreshCw } from "lucide-react";
import { Button } from "./button";
import { Skeleton } from "./skeleton";

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-input-border bg-surface px-6 py-12 text-center">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-muted text-primary"
      >
        {icon ?? <Inbox className="size-6" />}
      </span>
      <h2 className="font-heading text-h3 font-semibold">{title}</h2>
      <p className="max-w-md text-small text-muted-foreground">{description}</p>
      {action}
    </section>
  );
}

export function ErrorState({
  title = "This view could not load",
  description = "Try again. Your existing work is preserved.",
  onRetry,
  isRetrying = false,
}: {
  title?: string;
  description?: string;
  onRetry: () => void;
  isRetrying?: boolean;
}) {
  return (
    <section
      role="alert"
      className="flex flex-col items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft p-6 text-danger-strong"
    >
      <CircleAlert aria-hidden="true" className="size-6" />
      <h2 className="font-heading text-h3 font-semibold">{title}</h2>
      <p className="text-small">{description}</p>
      <Button variant="secondary" isPending={isRetrying} onPress={onRetry}>
        <RefreshCw aria-hidden="true" />
        Try again
      </Button>
    </section>
  );
}

export function ListSkeleton({
  label = "Loading records",
  count = 3,
}: {
  label?: string;
  count?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-4"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-lg border border-border bg-surface p-5"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="h-5 w-1/2" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
