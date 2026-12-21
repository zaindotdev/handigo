"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  Pencil,
  Plus,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createServiceRequest } from "@/mutations/service-request";
import type { ServiceCategory } from "@/mutations/service-category";
import {
  EMPTY_JOB_FORM,
  JOB_STEPS,
  formatJobDeadline,
  jobIssueFromErrors,
  localDateTimeInput,
  prepareJobRequest,
  validateJobStep,
  type JobCoordinates,
  type JobIssue,
} from "@/lib/post-job";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CameraCapture } from "./camera-capture";
import { DeadlinePicker } from "@/components/service-requests/deadline-picker";

const EASE = [0.22, 1, 0.36, 1] as const;

const MotionOverlay = motion.create(ModalOverlay);
const MotionModal = motion.create(Modal);

const pillInput = "h-12 rounded-full px-5";
const pillSelect = "h-12 w-full rounded-full px-5";

const TITLE_MAX = 150;
const DESCRIPTION_MAX = 5000;

const STEP_LABELS = ["Service", "Details", "Location", "Budget", "Review"];
const STEP_TITLES = [
  "What do you need?",
  "Describe it",
  "Where are you?",
  "Budget and deadline",
  "Ready to post?",
];

function useJobLocation(isOpen: boolean) {
  const [coords, setCoords] = useState<JobCoordinates | null>(null);
  const [loading, setLoading] = useState(false);
  const attempt = useRef(0);

  const requestLocation = useCallback(() => {
    const currentAttempt = ++attempt.current;
    if (!navigator.geolocation) {
      toast.error(
        "Your browser doesn't support location. Try a different browser.",
      );
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (attempt.current !== currentAttempt) return;
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLoading(false);
      },
      (failure) => {
        if (attempt.current !== currentAttempt) return;
        toast.error(
          failure.code === 1
            ? "Allow location for this site in your browser settings."
            : "We couldn't find you. Check your connection.",
        );
        setLoading(false);
      },
      { timeout: 15000, maximumAge: 300000 },
    );
  }, []);

  useEffect(() => {
    if (!isOpen || coords) return;
    const timer = window.setTimeout(requestLocation, 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, coords, requestLocation]);

  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  return { coords, loading, requestLocation };
}

export function PostJobDialog({
  isOpen,
  onOpenChange,
  initialTitle = "",
  categories,
  categoriesLoading,
  onPosted,
  showTrigger = true,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initialTitle?: string;
  categories: ServiceCategory[];
  categoriesLoading: boolean;
  onPosted: () => void;
  showTrigger?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => ({
    ...EMPTY_JOB_FORM,
    title: initialTitle,
  }));
  const [issue, setIssue] = useState<JobIssue | null>(null);
  const [minDeadline, setMinDeadline] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);

  const { coords, loading: locating, requestLocation } = useJobLocation(isOpen);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || step !== 3) return;
    const updateMinimum = () =>
      setMinDeadline(localDateTimeInput(new Date(Date.now() + 60000)));
    const timer = window.setTimeout(updateMinimum, 0);
    const interval = window.setInterval(updateMinimum, 60000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) return;
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step, isOpen]);

  useEffect(() => {
    if (issue) toast.error(issue.message);
  }, [issue]);

  const { mutate: submitRequest, isPending: submitting } = useMutation({
    mutationFn: createServiceRequest,
    onSuccess: (result) => {
      if (!result.success) {
        const problem = jobIssueFromErrors(result.errors);
        setIssue(problem);
        setStep(problem.step);
        return;
      }
      onPosted();
      setForm(EMPTY_JOB_FORM);
      setStep(0);
      setPhotos([]);
      setIssue(null);
      onOpenChange(false);
      toast.success("Job posted. Pros can now send offers.");
    },
    onError: () =>
      setIssue({
        step,
        field: "form",
        message: "Couldn't connect. Your details are saved, try again.",
      }),
  });

  const goToStep = (nextStep: number) => {
    setIssue(null);
    setStep(nextStep);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setIssue(null);
    if (step < 4) {
      const problem = validateJobStep(form, coords, step);
      if (problem) {
        setIssue(problem);
        return;
      }
      setStep(step + 1);
      return;
    }
    const result = prepareJobRequest(form, coords);
    if (!result.success) {
      setIssue(result.issue);
      setStep(result.issue.step);
      return;
    }
    submitRequest({ ...result.data, imageUrls: photos });
  };

  const invalid = (field: string) => issue?.field === field;

  const review = [
    {
      label: "Service",
      value:
        categories.find((c) => c.id === form.serviceCategoryId)?.name ??
        "Not chosen",
      step: 0,
    },
    {
      label: "Urgency",
      value: { LOW: "Low", MEDIUM: "Medium", HIGH: "High" }[form.urgencyLevel],
      step: 0,
    },
    { label: "Title", value: form.title, step: 1 },
    { label: "Details", value: form.description, step: 1 },
    {
      label: "Budget",
      value: `PKR ${Number(form.budget).toLocaleString("en-PK")}`,
      step: 3,
    },
    {
      label: "Offers until",
      value: formatJobDeadline(form.bidDeadline),
      step: 3,
    },
  ];

  const total = JOB_STEPS.length;
  const descriptionLength = form.description.length;
  const descriptionNearLimit = descriptionLength >= DESCRIPTION_MAX * 0.9;

  return (
    <>
      {showTrigger && (
        <Button
          size="lg"
          className="w-full gap-2 rounded-full sm:w-auto"
          onPress={() => onOpenChange(true)}
        >
          <Plus className="size-5" aria-hidden="true" />
          Post a job
        </Button>
      )}

      <AnimatePresence>
        {isOpen && (
          <MotionOverlay
            isOpen
            onOpenChange={(open) => {
              if (!submitting) onOpenChange(open);
            }}
            isDismissable={!submitting}
            isKeyboardDismissDisabled={submitting}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-brand-ink/60 backdrop-blur-sm"
          >
            <MotionModal
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.45, ease: EASE }}
              className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-brand-paper shadow-lg outline-none"
            >
              <Dialog
                aria-label="Post a job"
                className="flex min-h-0 flex-1 flex-col outline-none"
              >
                {/* Handle */}
                <div className="flex shrink-0 justify-center pt-3" aria-hidden>
                  <span className="h-1.5 w-12 rounded-full bg-foreground/15" />
                </div>

                {/* Header */}
                <div className="shrink-0 px-5 pb-4 pt-3 sm:px-8">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
                        Step {step + 1} of {total} · {STEP_LABELS[step]}
                      </p>
                      <Heading
                        slot="title"
                        className="mt-2 font-display text-3xl font-extrabold leading-[.95] tracking-[-.04em] text-brand-ink sm:text-4xl"
                      >
                        {STEP_TITLES[step]}
                      </Heading>
                    </div>
                    <button
                      type="button"
                      aria-label="Close"
                      disabled={submitting}
                      onClick={() => onOpenChange(false)}
                      className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                    >
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  </div>

                  <ol
                    aria-label="Job progress"
                    className="mt-5 grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }}
                  >
                    {STEP_LABELS.map((label, index) => (
                      <li
                        key={label}
                        aria-current={index === step ? "step" : undefined}
                        className="relative h-1.5 overflow-hidden rounded-full bg-foreground/10"
                      >
                        <motion.span
                          className="absolute inset-0 origin-left rounded-full bg-primary"
                          initial={false}
                          animate={{ scaleX: index <= step ? 1 : 0 }}
                          transition={{ duration: 0.4, ease: EASE }}
                        />
                        <span className="sr-only">
                          {label}
                          {index < step
                            ? ", completed"
                            : index === step
                              ? ", current step"
                              : ", upcoming"}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  aria-busy={submitting}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  {/* Body */}
                  <div
                    ref={bodyRef}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-2 [scrollbar-color:color-mix(in_oklab,currentColor_25%,transparent)_transparent] scrollbar-thin sm:px-8 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-foreground/20 [&::-webkit-scrollbar-track]:bg-transparent"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={step}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{ duration: 0.22, ease: EASE }}
                      >
                        {step === 0 && (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label id="post-category-label">Service</Label>
                              <Select
                                aria-labelledby="post-category-label"
                                isInvalid={invalid("serviceCategoryId")}
                                selectedKey={form.serviceCategoryId || null}
                                onSelectionChange={(key) =>
                                  setForm((current) => ({
                                    ...current,
                                    serviceCategoryId: String(key ?? ""),
                                  }))
                                }
                                isDisabled={categoriesLoading}
                              >
                                <SelectTrigger className={pillSelect}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {categories.map((category) => (
                                    <SelectItem
                                      key={category.id}
                                      id={category.id}
                                    >
                                      {category.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {!categoriesLoading && !categories.length && (
                                <p className="text-sm text-danger-strong">
                                  Services couldn&apos;t load. Refresh and try
                                  again.
                                </p>
                              )}
                            </div>
                            <div className="space-y-2">
                              <Label id="post-urgency-label">Urgency</Label>
                              <Select
                                aria-labelledby="post-urgency-label"
                                selectedKey={form.urgencyLevel}
                                onSelectionChange={(key) =>
                                  setForm((current) => ({
                                    ...current,
                                    urgencyLevel:
                                      key as typeof current.urgencyLevel,
                                  }))
                                }
                              >
                                <SelectTrigger className={pillSelect}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem id="LOW">Low</SelectItem>
                                  <SelectItem id="MEDIUM">Medium</SelectItem>
                                  <SelectItem id="HIGH">High</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        )}

                        {step === 1 && (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label htmlFor="post-job-title">Title</Label>
                              <Input
                                id="post-job-title"
                                value={form.title}
                                maxLength={TITLE_MAX}
                                aria-invalid={invalid("title")}
                                onChange={(event) =>
                                  setForm((current) => ({
                                    ...current,
                                    title: event.target.value,
                                  }))
                                }
                                placeholder="Fix the kitchen electric board"
                                className={pillInput}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Photos</Label>
                              <CameraCapture
                                files={photos}
                                onChange={setPhotos}
                                disabled={submitting}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="post-job-description">
                                Details
                              </Label>
                              <div className="relative">
                                <Textarea
                                  id="post-job-description"
                                  value={form.description}
                                  maxLength={DESCRIPTION_MAX}
                                  aria-invalid={invalid("description")}
                                  aria-describedby="post-job-description-count"
                                  onChange={(event) =>
                                    setForm((current) => ({
                                      ...current,
                                      description: event.target.value,
                                    }))
                                  }
                                  placeholder="What's wrong? Anything to bring?"
                                  rows={4}
                                  className="resize-none rounded-3xl px-5 pb-9 pt-3"
                                />
                                <span
                                  id="post-job-description-count"
                                  className={cn(
                                    "pointer-events-none absolute bottom-3 inset-e-5 text-xs font-medium tabular-nums transition-colors",
                                    descriptionNearLimit
                                      ? "text-danger-strong"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {descriptionLength.toLocaleString("en-US")} /{" "}
                                  {DESCRIPTION_MAX.toLocaleString("en-US")}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {step === 2 && (
                          <div className="space-y-3">
                            <div
                              className={cn(
                                "flex items-center gap-4 rounded-3xl p-5",
                                coords
                                  ? "bg-brand-ink text-white"
                                  : "border border-dashed border-border bg-background/60",
                              )}
                            >
                              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                                {coords ? (
                                  <Check className="size-5" strokeWidth={3} />
                                ) : (
                                  <MapPin className="size-5" />
                                )}
                              </span>
                              <div>
                                <p className="font-heading text-base font-semibold">
                                  {coords
                                    ? "Location ready"
                                    : locating
                                      ? "Finding you…"
                                      : "Location needed"}
                                </p>
                                <p
                                  className={cn(
                                    "mt-0.5 text-sm",
                                    coords
                                      ? "text-white/70"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {coords
                                    ? "Your exact address stays private."
                                    : "Allow access when your browser asks."}
                                </p>
                              </div>
                            </div>
                            {!coords && (
                              <Button
                                type="button"
                                variant="outline"
                                isDisabled={locating}
                                onPress={requestLocation}
                                className="h-11 gap-2 rounded-full px-5"
                              >
                                <MapPin className="size-4" aria-hidden="true" />
                                {locating ? "Finding…" : "Try again"}
                              </Button>
                            )}
                          </div>
                        )}

                        {step === 3 && (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label htmlFor="post-job-budget">
                                Budget (PKR)
                              </Label>
                              <Input
                                id="post-job-budget"
                                type="number"
                                min={0.01}
                                step={0.01}
                                max={99999999}
                                value={form.budget}
                                aria-invalid={invalid("budget")}
                                onChange={(event) =>
                                  setForm((current) => ({
                                    ...current,
                                    budget: event.target.value,
                                  }))
                                }
                                placeholder="5,000"
                                className={pillInput}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label id="post-job-deadline-label">
                                Offers until
                              </Label>
                              <DeadlinePicker
                                labelledBy="post-job-deadline-label"
                                min={minDeadline}
                                value={form.bidDeadline}
                                invalid={invalid("bidDeadline")}
                                onChange={(bidDeadline: string) =>
                                  setForm((current) => ({
                                    ...current,
                                    bidDeadline,
                                  }))
                                }
                              />
                            </div>
                          </div>
                        )}

                        {step === 4 && (
                          <dl className="divide-y divide-border rounded-3xl border border-border bg-background/70">
                            {review.map(({ label, value, step: editStep }) => (
                              <div
                                key={label}
                                className="flex items-start justify-between gap-4 px-4 py-3"
                              >
                                <div className="min-w-0">
                                  <dt className="text-xs font-bold uppercase tracking-[.12em] text-primary">
                                    {label}
                                  </dt>
                                  <dd className="mt-1 line-clamp-3 whitespace-pre-wrap wrap-break-words text-sm font-semibold text-brand-ink">
                                    {value}
                                  </dd>
                                </div>
                                <button
                                  type="button"
                                  aria-label={`Edit ${label.toLowerCase()}`}
                                  disabled={submitting}
                                  onClick={() => goToStep(editStep)}
                                  className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground/70 transition-colors hover:bg-brand-lime hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                                >
                                  <Pencil
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            ))}
                          </dl>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Footer */}
                  <div className="flex shrink-0 gap-3 border-t border-border bg-brand-paper px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-8">
                    {step > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        aria-label="Back"
                        isDisabled={submitting}
                        onPress={() => goToStep(step - 1)}
                        className="size-12 shrink-0 rounded-full p-0"
                      >
                        <ArrowLeft className="size-5" aria-hidden="true" />
                      </Button>
                    )}
                    <Button
                      type="submit"
                      size="lg"
                      isDisabled={submitting || (step === 2 && locating)}
                      isPending={submitting}
                      className="h-12 flex-1 gap-2 rounded-full px-6"
                    >
                      {step === 4 ? (
                        <>
                          <Send className="size-4" aria-hidden="true" />
                          {submitting ? "Posting…" : "Post job"}
                        </>
                      ) : (
                        <>
                          Continue
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Dialog>
            </MotionModal>
          </MotionOverlay>
        )}
      </AnimatePresence>
    </>
  );
}