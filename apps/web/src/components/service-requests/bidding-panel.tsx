"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  CalendarClock,
  Clock,
  HandCoins,
  Loader2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocket } from "@/context/socket-context";
import {
  BID_LIMITS,
  deleteBid,
  isBidExpired,
  listBids,
  placeBid,
  updateBid,
  type Bid,
} from "@/mutations/bid";
import { cn } from "@/lib/utils";

const MotionOverlay = motion.create(ModalOverlay);
const MotionModal = motion.create(Modal);

const EASE = [0.22, 1, 0.36, 1] as const;

const EXPIRY_OPTIONS = [6, 12, 24, 48, 72] as const;

const inputClass = "h-12 rounded-full px-5";
const textareaClass = "resize-none rounded-3xl px-5 pb-9 pt-3";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });

function timeLeft(iso: string, now: number) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;

  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(minutes, 1)}m`;
}

function expiryLabel(hours: number) {
  if (hours < 24) return `${hours} hours`;
  const days = hours / 24;
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/*
 * The whole offer experience for a technician on one job:
 * no offer yet (dark call to action), a live offer (status card with edit and
 * withdraw), or a closed job. The page only needs to render this component.
 */
export function BidPanel({
  serviceRequestId,
  requestStatus,
  bidDeadline,
}: {
  serviceRequestId: string;
  requestStatus: string;
  /** The request's own offer deadline, used to close new offers after it */
  bidDeadline?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [expiresInHours, setExpiresInHours] = useState<number>(
    BID_LIMITS.expiresDefaultHours,
  );
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const queryClient = useQueryClient();
  const { socket } = useSocket();

  // Same key the customer page uses, so both sides share one cache entry
  const bidsKey = ["bids", { serviceRequestId }] as const;

  const bidsQuery = useQuery({
    queryKey: bidsKey,
    // For a technician the server only returns their own bids
    queryFn: () => listBids({ serviceRequestId }),
    retry: false,
  });

  const bid: Bid | undefined = bidsQuery.data?.success
    ? bidsQuery.data.data.find((b) => b.serviceRequestId === serviceRequestId)
    : undefined;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: bidsKey });
    void queryClient.invalidateQueries({
      queryKey: ["serviceRequest", serviceRequestId],
    });
  };

  // Keep the countdown fresh
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Realtime: accepted, rejected, updated and deleted bids refresh the panel
  useEffect(() => {
    if (!socket) return;

    const onBidEvent = (payload: { serviceRequestId?: string }) => {
      if (payload.serviceRequestId !== serviceRequestId) return;
      void queryClient.invalidateQueries({
        queryKey: ["bids", { serviceRequestId }],
      });
      void queryClient.invalidateQueries({
        queryKey: ["serviceRequest", serviceRequestId],
      });
    };

    const events = [
      "bid.created",
      "bid.updated",
      "bid.accepted",
      "bid.rejected",
      "bid.deleted",
    ];
    events.forEach((event) => socket.on(event, onBidEvent));
    return () => events.forEach((event) => socket.off(event, onBidEvent));
  }, [socket, serviceRequestId, queryClient]);

  /* ----------------------------- mutations ----------------------------- */

  const create = useMutation({
    mutationFn: () =>
      placeBid(serviceRequestId, {
        amount: Number(amount),
        message: message.trim() || undefined,
        expiresInHours,
      }),
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Failed to submit your offer.");
        return;
      }
      toast.success("Your offer was submitted.");
      setOpen(false);
      refresh();
    },
    onError: () => toast.error("Failed to submit your offer."),
  });

  const update = useMutation({
    mutationFn: () => {
      // Send only what changed. The server needs at least one field.
      const changes: { amount?: number; message?: string } = {};
      if (Number(amount) !== Number(bid?.amount)) {
        changes.amount = Number(amount);
      }
      if (message.trim() !== (bid?.message ?? "")) {
        changes.message = message.trim();
      }
      return updateBid(bid!.id, changes as { amount: number });
    },
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Could not update your offer.");
        return;
      }
      toast.success("Your offer was updated.");
      setOpen(false);
      refresh();
    },
    onError: () => toast.error("Could not update your offer."),
  });

  const withdraw = useMutation({
    mutationFn: () => deleteBid(bid!.id),
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Could not withdraw your offer.");
        return;
      }
      toast.success("Offer withdrawn.");
      setConfirmWithdraw(false);
      refresh();
    },
    onError: () => toast.error("Could not withdraw your offer."),
  });

  /* ------------------------------- form -------------------------------- */

  const amountNumber = Number(amount);
  const amountValid =
    amount !== "" &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0 &&
    amountNumber <= BID_LIMITS.amountMax;
  const amountTooHigh = amount !== "" && amountNumber > BID_LIMITS.amountMax;
  const messageTooLong = message.length > BID_LIMITS.messageMax;

  const changed =
    mode === "edit" && bid
      ? amountNumber !== Number(bid.amount) ||
        message.trim() !== (bid.message ?? "")
      : true;

  const canSubmit = amountValid && !messageTooLong && changed;
  const submitting = create.isPending || update.isPending;

  const openCreate = () => {
    setMode("create");
    setAmount("");
    setMessage("");
    setExpiresInHours(BID_LIMITS.expiresDefaultHours);
    setOpen(true);
  };

  const openEdit = () => {
    if (!bid) return;
    setMode("edit");
    setAmount(String(Number(bid.amount)));
    setMessage(bid.message ?? "");
    setOpen(true);
  };

  /* ------------------------------- states ------------------------------ */

  if (bidsQuery.isLoading) {
    return (
      <Skeleton
        className="h-40 rounded-3xl"
        role="status"
        aria-label="Loading your offer"
      />
    );
  }

  const deadlinePassed = bidDeadline
    ? new Date(bidDeadline).getTime() <= now
    : false;

  let card: React.ReactNode;

  if (!bid && (requestStatus !== "PENDING" || deadlinePassed)) {
    /* Closed */
    card = (
      <section
        aria-label="Offer"
        className="flex items-center gap-3 rounded-3xl border border-dashed border-border bg-card p-5 sm:p-6"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground/5 text-foreground/70">
          <Clock className="size-5" aria-hidden />
        </span>
        <p className="font-heading text-lg font-semibold">
          This job is no longer taking offers.
        </p>
      </section>
    );
  } else if (!bid) {
    /* No offer yet: the dark call to action */
    card = (
      <motion.section
        aria-label="Send an offer"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="flex flex-col gap-6 rounded-3xl bg-brand-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div className="max-w-xl">
          <h3 className="font-display text-3xl font-extrabold leading-[1.05] tracking-[-.03em] sm:text-4xl">
            Send your <span className="text-brand-lime">offer.</span>
          </h3>
          <p className="mt-3 text-pretty leading-7 text-white/70">
            Set a fair price and explain your approach. The customer compares
            offers and hires one pro.
          </p>
        </div>
        <Button
          variant="on-dark"
          size="lg"
          className="shrink-0 gap-2 rounded-full"
          onPress={openCreate}
        >
          <HandCoins className="size-5" aria-hidden />
          Send offer
        </Button>
      </motion.section>
    );
  } else {
    /* Existing offer */
    const expired = isBidExpired(bid);
    const left = timeLeft(bid.expiresAt, now);
    const pending = bid.bidStatus === "PENDING";
    const live = pending && !expired;
    const accepted = bid.bidStatus === "ACCEPTED";
    const rejected = bid.bidStatus === "REJECTED";

    const pill = accepted
      ? { label: "Accepted", style: "bg-primary text-primary-foreground" }
      : rejected
        ? { label: "Declined", style: "bg-danger-soft text-danger-strong" }
        : expired
          ? { label: "Expired", style: "bg-muted text-muted-foreground" }
          : { label: "Awaiting customer", style: "bg-brand-lime text-brand-ink" };

    const note = live && left
      ? `Expires in ${left}`
      : pending
        ? "This offer has expired"
        : accepted
          ? "The customer chose your offer"
          : "The customer chose another pro";

    card = (
      <motion.section
        aria-labelledby="offer-heading"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
        className={cn(
          "grid gap-5 rounded-3xl border p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10",
          accepted
            ? "border-brand-lime bg-brand-lime/15"
            : "border-border bg-card",
          rejected && "opacity-70",
        )}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${pill.style}`}
            >
              {pill.label}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CalendarClock className="size-3.5 text-primary" aria-hidden />
              {note}
            </span>
          </div>

          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Placed {formatDate(bid.createdAt)}
          </p>

          {bid.message && (
            <p className="mt-4 max-w-2xl whitespace-pre-wrap text-pretty leading-7 text-muted-foreground">
              {bid.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:items-end">
          <p className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
            <span className="me-1.5 text-xs font-bold text-muted-foreground">
              PKR
            </span>
            {Number(bid.amount).toLocaleString()}
          </p>

          {live &&
            (confirmWithdraw ? (
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                <p className="me-1 text-sm font-semibold">Withdraw this offer?</p>
                <Button
                  className="h-11 rounded-full bg-destructive px-5 text-white hover:bg-destructive/90"
                  isDisabled={withdraw.isPending}
                  onPress={() => withdraw.mutate()}
                >
                  {withdraw.isPending && <Loader2 className="animate-spin" />}
                  Yes, withdraw
                </Button>
                <Button
                  variant="outline"
                  className="h-11 rounded-full px-5"
                  onPress={() => setConfirmWithdraw(false)}
                >
                  Keep it
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <Button className="h-11 gap-2 rounded-full px-5" onPress={openEdit}>
                  <Pencil className="size-4" aria-hidden />
                  Edit offer
                </Button>
                <Button
                  variant="outline"
                  className="h-11 gap-2 rounded-full px-5"
                  onPress={() => setConfirmWithdraw(true)}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Withdraw
                </Button>
              </div>
            ))}
        </div>
      </motion.section>
    );
  }

  /* -------------------------------- sheet ------------------------------- */

  return (
    <>
      {card}

      <AnimatePresence>
        {open && (
          <MotionOverlay
            isOpen
            onOpenChange={setOpen}
            isDismissable
            className="fixed inset-0 z-50 flex items-end justify-center bg-brand-ink/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <MotionModal
              className="w-full max-w-xl outline-none"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <AriaDialog
                aria-label={mode === "create" ? "Send an offer" : "Edit your offer"}
                className="flex max-h-[92dvh] flex-col rounded-t-4xl bg-background px-5 pt-3 shadow-2xl outline-none sm:px-6"
              >
                <span
                  className="mx-auto mb-4 block h-1 w-10 shrink-0 rounded-full bg-foreground/15"
                  aria-hidden
                />

                <div className="flex shrink-0 items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
                      {mode === "create" ? "New offer" : "Edit offer"}
                    </p>
                    <Heading
                      slot="title"
                      className="mt-1 font-display text-3xl font-extrabold tracking-[-.04em]"
                    >
                      {mode === "create" ? "Name your price" : "Update your offer"}
                    </Heading>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-5" aria-hidden />
                  </button>
                </div>

                <form
                  className="mt-6 flex min-h-0 flex-1 flex-col"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!canSubmit || submitting) return;
                    if (mode === "create") create.mutate();
                    else update.mutate();
                  }}
                >
                  <div className="min-h-40 flex-1 space-y-5 overflow-y-auto pb-2">
                    <div>
                      <label htmlFor="bid-amount" className="text-sm font-semibold">
                        Your price
                      </label>
                      <div className="relative mt-2">
                        <span
                          aria-hidden
                          className="pointer-events-none absolute start-5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground"
                        >
                          PKR
                        </span>
                        <Input
                          id="bid-amount"
                          type="number"
                          inputMode="decimal"
                          autoFocus
                          min={1}
                          max={BID_LIMITS.amountMax}
                          required
                          value={amount}
                          aria-invalid={amountTooHigh || undefined}
                          aria-describedby="bid-amount-hint"
                          onChange={(event) => setAmount(event.target.value)}
                          placeholder="1500"
                          className={`${inputClass} ps-16 font-display text-lg font-extrabold`}
                        />
                      </div>
                      <p
                        id="bid-amount-hint"
                        className={cn(
                          "mt-2 px-1 text-xs",
                          amountTooHigh
                            ? "text-danger-strong"
                            : "text-muted-foreground",
                        )}
                      >
                        {amountTooHigh
                          ? `The most you can offer is PKR ${BID_LIMITS.amountMax.toLocaleString("en-US")}.`
                          : "The customer sees this price before they decide."}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="bid-message" className="text-sm font-semibold">
                        Message{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </label>
                      <div className="relative mt-2">
                        <Textarea
                          id="bid-message"
                          value={message}
                          rows={4}
                          aria-invalid={messageTooLong || undefined}
                          aria-describedby="bid-message-count"
                          onChange={(event) => setMessage(event.target.value)}
                          placeholder="Describe how you can help with this job."
                          className={textareaClass}
                        />
                        <span
                          id="bid-message-count"
                          className={cn(
                            "pointer-events-none absolute bottom-3 inset-e-5 text-xs font-medium tabular-nums transition-colors",
                            messageTooLong
                              ? "text-danger-strong"
                              : "text-muted-foreground",
                          )}
                        >
                          {message.length.toLocaleString("en-US")} /{" "}
                          {BID_LIMITS.messageMax.toLocaleString("en-US")}
                        </span>
                      </div>
                    </div>

                    {mode === "create" && (
                      <div>
                        <p id="bid-expiry-label" className="text-sm font-semibold">
                          Offer stays open for
                        </p>
                        <div
                          role="radiogroup"
                          aria-labelledby="bid-expiry-label"
                          className="mt-2 flex flex-wrap gap-2"
                        >
                          {EXPIRY_OPTIONS.map((hours) => {
                            const selected = expiresInHours === hours;
                            return (
                              <button
                                key={hours}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => setExpiresInHours(hours)}
                                className={`min-h-11 cursor-pointer rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  selected
                                    ? "border-brand-ink bg-brand-ink text-white"
                                    : "border-border bg-card text-foreground hover:border-brand-lime"
                                }`}
                              >
                                {expiryLabel(hours)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 gap-2 border-t border-border pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 flex-1 rounded-full px-6"
                      isDisabled={!canSubmit || submitting}
                    >
                      {submitting && <Loader2 className="animate-spin" />}
                      {mode === "create" ? "Send offer" : "Save changes"}
                    </Button>
                  </div>
                </form>
              </AriaDialog>
            </MotionModal>
          </MotionOverlay>
        )}
      </AnimatePresence>
    </>
  );
}