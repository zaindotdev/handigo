"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";

import { createRating, getRatingForRequest } from "@/mutations/ratings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

const EASE = [0.22, 1, 0.36, 1] as const;
const LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];
const MAX_FEEDBACK = 2000;

function Stars({
  value,
  onChange,
  size = "size-9",
}: {
  value: number;
  onChange?: (value: number) => void;
  size?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  if (!onChange) {
    return (
      <div
        role="img"
        aria-label={`${value} out of 5 stars`}
        className="flex gap-1"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`${size} ${
              n <= value ? "fill-brand-lime text-brand-lime" : "text-white/25"
            }`}
            aria-hidden
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className="flex gap-1"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          className="cursor-pointer rounded-full p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <Star
            className={`${size} transition-colors ${
              n <= shown
                ? "fill-brand-lime text-brand-lime"
                : "text-foreground/25"
            }`}
            aria-hidden
          />
        </button>
      ))}
    </div>
  );
}

export function RateJob({
  serviceRequestId,
  technicianUserId,
  technicianName,
  jobTitle,
}: {
  serviceRequestId: string;
  technicianUserId: string;
  technicianName?: string;
  jobTitle: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["rating", serviceRequestId];

  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => getRatingForRequest(serviceRequestId),
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createRating({
        serviceRequestId,
        revieweeId: technicianUserId,
        rating: stars,
        feedback: feedback.trim() || undefined,
      }),
    onSuccess: (res) => {
      // Always refetch so an "already rated" 409 shows the saved review
      void queryClient.invalidateQueries({ queryKey });

      if (res.success) {
        setError(null);
        // Pro cards show an average, so refresh the search results too
        void queryClient.invalidateQueries({ queryKey: ["professionals"] });
        toast.success("Thanks for your review.");
        return;
      }
      setError(res.errors.form?.[0] ?? "Could not submit your rating.");
    },
    onError: () => setError("Could not submit your rating."),
  });

  if (isLoading) {
    return <Skeleton className="mt-10 h-56 rounded-3xl" />;
  }

  const existing = data?.success ? data.data : null;

  if (existing) {
    return (
      <motion.section
        aria-labelledby="rating-heading"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="mt-10 rounded-3xl bg-brand-ink p-6 text-white sm:p-8"
      >
        <h2
          id="rating-heading"
          className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime"
        >
          Your review
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Stars value={existing.rating} size="size-8" />
          <span className="font-display text-3xl font-extrabold tracking-[-.03em]">
            {existing.rating}.0
          </span>
        </div>
        {existing.feedback && (
          <p className="mt-5 max-w-2xl text-pretty leading-7 text-white/85">
            {existing.feedback}
          </p>
        )}
        <p className="mt-5 text-xs font-medium text-white/60">
          Reviewed {existing.technicianProfile.user.firstName}{" "}
          {existing.technicianProfile.user.lastName} on{" "}
          {new Date(existing.createdAt).toLocaleDateString("en-PK", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </p>
      </motion.section>
    );
  }

  return (
    <motion.section
      aria-labelledby="rating-heading"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="mt-10 rounded-3xl border border-border bg-card p-6 sm:p-8"
    >
      <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
        Rate your pro
      </p>
      <h2
        id="rating-heading"
        className="mt-2 font-display text-3xl font-extrabold tracking-[-.04em] sm:text-4xl"
      >
        How was {technicianName ?? "your pro"}?
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Your review is for the work on “{jobTitle}”.
      </p>

      <form
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (stars === 0) {
            setError("Pick a star rating first.");
            return;
          }
          setError(null);
          mutation.mutate();
        }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Stars value={stars} onChange={setStars} />
          <span className="min-w-20 text-sm font-semibold text-muted-foreground">
            {stars > 0 ? LABELS[stars - 1] : ""}
          </span>
        </div>

        <div>
          <label htmlFor="rating-feedback" className="sr-only">
            Feedback
          </label>
          <Textarea
            id="rating-feedback"
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            maxLength={MAX_FEEDBACK}
            rows={4}
            placeholder={`Tell others what it was like working with ${
              technicianName ?? "this pro"
            } (optional)`}
          />
          <p className="mt-1.5 text-end text-xs text-muted-foreground">
            {feedback.length}/{MAX_FEEDBACK}
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" isDisabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
          Submit review
        </Button>
      </form>
    </motion.section>
  );
}