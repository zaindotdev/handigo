"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { ArrowLeft, Check, CircleAlert, Edit3, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

import { ErrorState, EmptyState, ListSkeleton } from "@/components/ui/data-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createAddress,
  getAddresses,
  removeAddress,
  updateAddress,
  type AddressInput,
  type SavedAddress,
} from "@/mutations/address";

const EASE = [0.22, 1, 0.36, 1] as const;
const emptyForm: AddressInput = {
  label: "",
  street: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
};

function AddressForm({ address, onDone }: { address: SavedAddress | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<AddressInput>(
    address
      ? {
          label: address.label,
          street: address.street,
          city: address.city,
          state: address.state,
          zipCode: address.zipCode,
          country: address.country,
        }
      : emptyForm,
  );
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => (address ? updateAddress(address.id, form) : createAddress(form)),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not save this address.");
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ["customer-addresses"] });
      onDone();
    },
    onError: () => setError("Could not save this address."),
  });

  const set = (key: keyof AddressInput, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        mutation.mutate();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="address-label">Address label</Label>
        <Input
          id="address-label"
          placeholder="Home, office, or family"
          value={form.label}
          onChange={(event) => set("label", event.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="address-street">Street address</Label>
        <Input
          id="address-street"
          autoComplete="street-address"
          value={form.street}
          onChange={(event) => set("street", event.target.value)}
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["city", "City", "address-level2"],
            ["state", "State / province", "address-level1"],
            ["zipCode", "Postal code", "postal-code"],
            ["country", "Country", "country-name"],
          ] as const
        ).map(([key, label, autoComplete]) => (
          <div className="space-y-2" key={key}>
            <Label htmlFor={`address-${key}`}>{label}</Label>
            <Input
              id={`address-${key}`}
              autoComplete={autoComplete}
              value={form[key]}
              onChange={(event) => set(key, event.target.value)}
              required
            />
          </div>
        ))}
      </div>
      {error && (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onPress={onDone}>
          Cancel
        </Button>
        <Button type="submit" isDisabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
          {address ? "Save changes" : "Add address"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function AddressCard({
  address,
  onEdit,
  onDelete,
  deleting,
}: {
  address: SavedAddress;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <article className="group rounded-3xl border border-border bg-card p-5 transition-colors hover:border-brand-lime sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
            <MapPin className="size-5" aria-hidden />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-xl font-semibold">{address.label}</h2>
              {address.isPrimary && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-ink px-2.5 py-1 text-xs font-bold text-white">
                  <Check className="size-3" aria-hidden />
                  Primary
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {address.street}
              <br />
              {address.city}, {address.state} {address.zipCode}
              <br />
              {address.country}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1 opacity-70 transition-opacity group-hover:opacity-100">
          <Button
            aria-label={`Edit ${address.label}`}
            size="icon-sm"
            variant="ghost"
            onPress={onEdit}
          >
            <Edit3 className="size-4" />
          </Button>
          {!address.isPrimary && (
            <Button
              aria-label={`Delete ${address.label}`}
              size="icon-sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              isDisabled={deleting}
              onPress={onDelete}
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function AddressesPage() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"create" | SavedAddress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["customer-addresses"],
    queryFn: getAddresses,
    retry: false,
  });
  const addresses = query.data?.success ? query.data.data : [];
  const deleteMutation = useMutation({
    mutationFn: removeAddress,
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not delete this address.");
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ["customer-addresses"] });
    },
    onError: () => setError("Could not delete this address."),
  });

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <Link
                href="/c/profile"
                className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
                Back to profile
              </Link>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Customer workspace
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
                Saved addresses
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Save the places where you book services for a faster checkout.
              </p>
            </div>
            <Button size="lg" className="rounded-full" onPress={() => setDialog("create")}>
              <Plus className="size-5" />
              Add address
            </Button>
          </motion.header>

          <div className="mt-8">
            {query.isLoading ? (
              <ListSkeleton label="Loading saved addresses" count={2} />
            ) : query.isError || query.data?.success === false ? (
              <ErrorState
                title="Your addresses could not load"
                onRetry={() => void query.refetch()}
              />
            ) : addresses.length === 0 ? (
              <EmptyState
                title="No saved addresses yet"
                description="Add a home, office, or another place where you would like to book a service."
                icon={<MapPin className="size-6" />}
                action={
                  <Button onPress={() => setDialog("create")}>
                    <Plus /> Add your first address
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {addresses.map((address) => (
                  <AddressCard
                    key={address.id}
                    address={address}
                    onEdit={() => setDialog(address)}
                    onDelete={() => {
                      setError(null);
                      deleteMutation.mutate(address.id);
                    }}
                    deleting={deleteMutation.isPending && deleteMutation.variables === address.id}
                  />
                ))}
              </div>
            )}
          </div>
          {error && (
            <Alert variant="destructive" className="mt-4">
              <CircleAlert className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <Dialog
          isOpen={dialog !== null}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        >
          <div>
            <DialogHeader>
              <DialogTitle>{dialog === "create" ? "Add an address" : "Edit address"}</DialogTitle>
              <DialogDescription>
                Use a clear label so you can select this place quickly when booking.
              </DialogDescription>
            </DialogHeader>
            <AddressForm
              key={dialog === "create" ? "create" : dialog?.id}
              address={dialog === "create" || dialog === null ? null : dialog}
              onDone={() => setDialog(null)}
            />
          </div>
        </Dialog>
      </main>
    </MotionConfig>
  );
}
