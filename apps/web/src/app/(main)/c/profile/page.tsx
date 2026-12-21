"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  CircleAlert,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
} from "lucide-react";

import { ErrorState, ListSkeleton } from "@/components/ui/data-state";
import { AccountSettingsForm } from "@/components/profile/account-settings-form";
import { toAddressDraft } from "@/components/profile/profile-fields";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GetMeQuery } from "@/mutations/auth";
import {
  getCustomerProfile,
  updateCustomerProfile,
  type CustomerProfile,
} from "@/mutations/customer";
import { SessionCard } from "@/components/profile/session-card";
import { DangerZone } from "@/components/profile/danger-zone";

const EASE = [0.22, 1, 0.36, 1] as const;

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold">
        {value || <span className="text-muted-foreground">Not added</span>}
      </dd>
    </div>
  );
}

/* A card that shows plain values until Edit is pressed. */
function SettingsCard({
  title,
  description,
  editing,
  onEdit,
  view,
  edit,
}: {
  title: string;
  description: string;
  editing: boolean;
  onEdit: () => void;
  view: React.ReactNode;
  edit: React.ReactNode;
}) {
  return (
    <section className="mx-auto w-full min-w-0 rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-heading text-xl font-semibold tracking-[-.01em]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {!editing && (
          <Button
            variant="outline"
            className="shrink-0 rounded-full"
            onPress={onEdit}
          >
            Edit
          </Button>
        )}
      </div>
      <div className="mt-5 min-w-0">{editing ? edit : view}</div>
    </section>
  );
}

function CustomerProfileForm({
  profile,
  onDone,
}: {
  profile: CustomerProfile;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState(profile.phone);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      updateCustomerProfile({
        phone: phone.trim(),
        // Addresses are managed on the Saved addresses page. Send the
        // current one back unchanged in case the endpoint requires it.
        address: toAddressDraft(profile.address),
      }),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not update your profile.");
        return;
      }
      setError(null);
      toast.success("Customer profile updated.");
      void queryClient.invalidateQueries({ queryKey: ["customer-profile"] });
      onDone();
    },
  });

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        mutation.mutate();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="customer-phone">Phone number</Label>
        <Input
          id="customer-phone"
          type="tel"
          autoComplete="tel"
          minLength={7}
          maxLength={20}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
        />
      </div>
      {error && (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button type="submit" isDisabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Save />
          )}
          Save changes
        </Button>
        <Button type="button" variant="outline" onPress={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function CustomerProfilePage() {
  const [editing, setEditing] = useState<"account" | "contact" | null>(null);
  const [scheduledOverride, setScheduledOverride] = useState<
    string | null | undefined
  >(undefined);

  const accountQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
    retry: false,
  });
  const profileQuery = useQuery({
    queryKey: ["customer-profile"],
    queryFn: getCustomerProfile,
    retry: false,
  });

  const account = accountQuery.data;
  const profile = profileQuery.data;

  if (accountQuery.isLoading || profileQuery.isLoading) {
    return (
      <main className="mx-auto flex min-h-96 w-full max-w-6xl items-center justify-center p-6">
        <ListSkeleton label="Loading your profile" />
      </main>
    );
  }

  if (
    accountQuery.isError ||
    profileQuery.isError ||
    !account?.success ||
    !profile?.success
  ) {
    return (
      <main className="mx-auto w-full max-w-6xl p-6">
        <ErrorState
          title="Your profile could not load"
          onRetry={() => {
            void accountQuery.refetch();
            void profileQuery.refetch();
          }}
        />
      </main>
    );
  }

  const user = account.data as {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    avatarUrl?: string | null; // adjust to your API field
    deletionScheduledFor?: string | null; // adjust to your API field
  };
  const scheduledFor =
    scheduledOverride === undefined
      ? (user.deletionScheduledFor ?? null)
      : scheduledOverride;
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full overflow-x-hidden bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
              Customer workspace
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
              Profile
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Keep your contact details up to date so every service
              experience starts smoothly.
            </p>
          </motion.header>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="relative mx-auto mt-8 w-full min-w-0 overflow-hidden rounded-4xl bg-brand-ink p-6 text-white sm:p-8"
          >
            <div
              aria-hidden
              className="absolute -inset-e-16 -top-24 size-64 rounded-full bg-brand-lime/20 blur-2xl"
            />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-5">
                <div className="shrink-0 rounded-full bg-white/10 p-1.5 ring-1 ring-white/15">
                  <UserAvatar user={user} size="xl" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white/60">
                    Welcome back
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-.04em] sm:text-4xl">
                    {fullName || "Your profile"}
                  </h2>
                  <p className="mt-2 flex min-w-0 items-center gap-2 text-sm text-white/70">
                    <Mail className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:flex-col sm:items-end sm:self-center">
                <div className="flex items-center gap-2 rounded-full bg-brand-lime px-4 py-2 text-sm font-bold text-brand-ink">
                  <ShieldCheck className="size-4" aria-hidden />
                  Customer account
                </div>
              </div>
            </div>
          </motion.section>

          {/* grid-cols-1 + min-w-0 children keep every card the same width
              as the hero card instead of growing with its content. */}
          <div className="mx-auto mt-6 grid w-full grid-cols-1 gap-4 lg:grid-cols-2">
            <SettingsCard
              title="Account"
              description="Your name and sign-in details."
              editing={editing === "account"}
              onEdit={() => setEditing("account")}
              view={
                <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <Field label="Name" value={fullName} />
                  <Field label="Email" value={user.email} />
                </dl>
              }
              edit={
                <div className="space-y-4">
                  <AccountSettingsForm key={user.id} user={account.data} />
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onPress={() => setEditing(null)}
                  >
                    Close
                  </Button>
                </div>
              }
            />

            <SettingsCard
              title="Contact"
              description="How pros reach you."
              editing={editing === "contact"}
              onEdit={() => setEditing("contact")}
              view={
                <div className="flex min-w-0 items-center gap-4 rounded-2xl bg-muted/50 p-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                    <Phone className="size-5" aria-hidden />
                  </span>
                  <dl className="min-w-0">
                    <Field label="Phone number" value={profile.data.phone} />
                  </dl>
                </div>
              }
              edit={
                <CustomerProfileForm
                  key={profile.data.id}
                  profile={profile.data}
                  onDone={() => setEditing(null)}
                />
              }
            />

            <Link
              href="/c/addresses" // adjust to your addresses route
              className="group mx-auto flex w-full min-w-0 items-center justify-between gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
            >
              <span className="flex min-w-0 items-center gap-3">
                <MapPin className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-heading text-xl font-semibold tracking-[-.01em]">
                    Saved addresses
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    View and manage the places you book services.
                  </span>
                </span>
              </span>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border transition-all duration-300 group-hover:rotate-45 group-hover:border-brand-lime group-hover:bg-brand-lime group-hover:text-brand-ink motion-reduce:transition-none">
                <ArrowUpRight className="size-5" aria-hidden />
              </span>
            </Link>

            <div className="mx-auto w-full min-w-0 space-y-6 lg:col-span-2 [&>*]:w-full [&>*]:min-w-0">
              <SessionCard email={user.email} />
              <DangerZone
                scheduledFor={scheduledFor}
                onScheduled={(date) => setScheduledOverride(date)}
                onCancelled={() => setScheduledOverride(null)}
              />
            </div>
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}