"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export function Breadcrumbs({
  items,
}: {
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-small">
        {items.map((item, index) => (
          <li
            key={`${index}-${item.label}`}
            className="inline-flex items-center gap-2"
          >
            {index > 0 && (
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground rtl:rotate-180"
              />
            )}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-muted-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  isLoading = false,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}) {
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p
        aria-live="polite"
        className="text-small text-muted-foreground tabular-nums"
      >
        Page {page} of {Math.max(1, totalPages)}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          isDisabled={isLoading || page <= 1}
          onPress={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
          Previous
        </Button>
        <Button
          variant="secondary"
          isDisabled={isLoading || page >= totalPages}
          onPress={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
        </Button>
      </div>
    </nav>
  );
}

export function Stepper({
  steps,
  currentStep,
}: {
  steps: string[];
  currentStep: number;
}) {
  return (
    <nav aria-label="Progress">
      <ol className="grid gap-2 sm:flex sm:flex-wrap sm:gap-4">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === currentStep ? "step" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2 text-small",
              index === currentStep
                ? "font-semibold text-primary"
                : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border border-input-border tabular-nums",
                index <= currentStep &&
                  "border-primary bg-primary-soft text-primary",
              )}
            >
              {index < currentStep ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                index + 1
              )}
            </span>
            <span>{step}</span>
            <span className="sr-only">
              {index < currentStep
                ? ", completed"
                : index === currentStep
                  ? ", current step"
                  : ", upcoming"}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-heading text-h1 font-semibold">{title}</h1>
        {description && (
          <p className="mt-3 max-w-2xl text-body text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
