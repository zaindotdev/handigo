"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, MotionConfig } from "motion/react";
import { toast } from "sonner";
import {
  Briefcase,
  CircleAlert,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { ErrorState, ListSkeleton } from "@/components/ui/data-state";
import { AccountSettingsForm } from "@/components/profile/account-settings-form";
import { SessionCard } from "@/components/profile/session-card";
import {
  AddressFields,
  LocationPicker,
  toAddressDraft,
  type Coordinates,
} from "@/components/profile/profile-fields";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { GetMeQuery } from "@/mutations/auth";
import {
  getServiceCategories,
  type ServiceCategory,
} from "@/mutations/service-category";
import {
  getTechnicianProfile,
  updateTechnicianProfile,
  type TechnicianProfile,
} from "@/mutations/technician";
import { DangerZone } from "@/components/profile/danger-zone";

const EASE = [0.22, 1, 0.36, 1] as const;

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-base font-semibold">
        {value || <span className="text-muted-foreground">Not added</span>}
      </dd>
    </div>
  );
}

/* A card that shows plain values until Edit is pressed. */
function SettingsCard({
  title,
  description,
  editing = false,
  onEdit,
  view,
  edit,
  className = "",
}: {
  title: string;
  description: string;
  editing?: boolean;
  onEdit?: () => void;
  view: React.ReactNode;
  edit?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-border bg-card p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-[-.01em]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {onEdit && !editing && (
          <Button variant="outline" onPress={onEdit}>
            Edit
          </Button>
        )}
      </div>
      <div className="mt-5">{editing && edit ? edit : view}</div>
    </section>
  );
}

function verificationStyle(status?: string) {
  const s = (status ?? "").toUpperCase();
  if (s === "REJECTED") return "bg-danger-soft text-danger-strong";
  if (/APPROV|VERIFIED/.test(s)) return "bg-brand-lime text-brand-ink";
  return "bg-foreground/5 text-foreground/70";
}

function Bio({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 220;

  return (
    <div>
      <p
        className={`whitespace-pre-wrap text-pretty text-base leading-7 ${
          !expanded && long ? "line-clamp-4" : ""
        }`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

function TechnicianProfileForm({
  profile,
  categories,
  onDone,
}: {
  profile: TechnicianProfile;
  categories: ServiceCategory[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [bio, setBio] = useState(profile.bio);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [experienceYears, setExperienceYears] = useState(
    String(profile.experienceYears),
  );
  const [serviceRadius, setServiceRadius] = useState(
    String(profile.serviceRadiusInKm),
  );
  const [available, setAvailable] = useState(profile.availabilityStatus);
  const [serviceIds, setServiceIds] = useState(() =>
    profile.serviceCategories.map(({ id }) => id),
  );
  const [address, setAddress] = useState(() => toAddressDraft(profile.address));
  const [location, setLocation] = useState<Coordinates>();
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      updateTechnicianProfile({
        bio: bio.trim(),
        phone: phone.trim() || null,
        experienceYears: Number(experienceYears),
        serviceRadiusInKm: Number(serviceRadius),
        availabilityStatus: available,
        serviceIds,
        address,
        ...(location && { currentLocation: location }),
      }),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not update your profile.");
        return;
      }
      setError(null);
      toast.success("Professional profile updated.");
      setLocation(undefined);
      void queryClient.invalidateQueries({ queryKey: ["technician-profile"] });
      onDone();
    },
  });

  const toggleService = (id: string, selected: boolean) => {
    setServiceIds((current) =>
      selected
        ? current.includes(id)
          ? current
          : [...current, id]
        : current.filter((currentId) => currentId !== id),
    );
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        if (!serviceIds.length)
          return setError("Select at least one service category.");
        mutation.mutate();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="technician-bio">Bio</Label>
        <Textarea
          id="technician-bio"
          minLength={20}
          maxLength={1000}
          rows={5}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          required
        />
        <p className="text-xs text-muted-foreground">
          {bio.trim().length}/1000 characters, minimum 20
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="technician-phone">Phone number</Label>
          <Input
            id="technician-phone"
            type="tel"
            autoComplete="tel"
            maxLength={20}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="experienceYears">Experience (years)</Label>
          <Input
            id="experienceYears"
            type="number"
            min={0}
            max={60}
            step={1}
            value={experienceYears}
            onChange={(event) => setExperienceYears(event.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="serviceRadius">Service radius (km)</Label>
          <Input
            id="serviceRadius"
            type="number"
            min={1}
            max={500}
            step="any"
            value={serviceRadius}
            onChange={(event) => setServiceRadius(event.target.value)}
            required
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background p-4">
        <div>
          <Label htmlFor="availability">Available for new jobs</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Turn this off when you do not want nearby job alerts.
          </p>
        </div>
        <Switch
          id="availability"
          isSelected={available}
          onChange={setAvailable}
        />
      </div>

      <div className="space-y-3">
        <Label>Services offered</Label>
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((category) => {
            const selected = serviceIds.includes(category.id);
            return (
              <label
                key={category.id}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm font-medium transition-colors ${
                  selected
                    ? "border-brand-ink bg-brand-ink/5"
                    : "border-border hover:border-brand-lime"
                }`}
              >
                <Checkbox
                  isSelected={selected}
                  onChange={(checked) => toggleService(category.id, checked)}
                />
                {category.name}
              </label>
            );
          })}
        </div>
      </div>

      <AddressFields value={address} onChange={setAddress} />
      <LocationPicker onChange={setLocation} onAddressChange={setAddress} />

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

export default function TechnicianProfilePage() {
  const [editing, setEditing] = useState<"account" | "professional" | null>(
    null,
  );

  const [scheduledOverride, setScheduledOverride] = useState<
      string | null | undefined
    >(undefined);

  const accountQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
    retry: false,
  });
  const profileQuery = useQuery({
    queryKey: ["technician-profile"],
    queryFn: getTechnicianProfile,
    retry: false,
  });
  const categoriesQuery = useQuery({
    queryKey: ["service-categories"],
    queryFn: getServiceCategories,
    retry: false,
  });

  const account = accountQuery.data;
  const profile = profileQuery.data;
  const categories = categoriesQuery.data;

  if (
    accountQuery.isLoading ||
    profileQuery.isLoading ||
    categoriesQuery.isLoading
  ) {
    return (
      <main className="mx-auto flex min-h-96 w-full max-w-6xl items-center justify-center p-6">
        <ListSkeleton label="Loading your profile" />
      </main>
    );
  }

  if (
    accountQuery.isError ||
    profileQuery.isError ||
    categoriesQuery.isError ||
    !account?.success ||
    !profile?.success ||
    !categories?.success
  ) {
    return (
      <main className="mx-auto w-full max-w-6xl p-6">
        <ErrorState
          title="Your profile could not load"
          onRetry={() => {
            void accountQuery.refetch();
            void profileQuery.refetch();
            void categoriesQuery.refetch();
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
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const pro = profile.data;
  const verificationStatus = pro.verification?.status;
  const verificationLabel = (verificationStatus ?? "Not submitted")
    .toLowerCase()
    .replaceAll("_", " ");

  const scheduledFor =
    scheduledOverride === undefined
      ? (user.deletionScheduledFor ?? null)
      : scheduledOverride;

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
              Professional workspace
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
              Profile
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              A complete profile helps customers choose you with confidence.
            </p>
          </motion.header>

          {/* Hero */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
            className="relative mt-8 overflow-hidden rounded-4xl bg-brand-ink p-6 text-white sm:p-8"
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

              <div className="flex items-center gap-2 self-start rounded-full bg-brand-lime px-4 py-2 text-sm font-bold text-brand-ink sm:self-center">
                <ShieldCheck className="size-4" aria-hidden />
                Professional account
              </div>
            </div>
          </motion.section>

          {/* Stats */}
          <motion.dl
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
            className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3"
          >
            <div className="flex flex-col justify-between gap-6 rounded-3xl border border-border bg-card p-5 sm:p-6">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
                <Briefcase className="size-4 text-primary" aria-hidden />
                Experience
              </dt>
              <dd className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
                {pro.experienceYears}
                <span className="ms-1.5 text-sm font-bold text-muted-foreground">
                  yrs
                </span>
              </dd>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-3xl bg-brand-ink p-5 text-white sm:p-6">
              <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-white/65">
                <MapPin className="size-4 text-brand-lime" aria-hidden />
                Service radius
              </dt>
              <dd className="font-display text-3xl font-extrabold leading-none tracking-[-.03em] sm:text-4xl">
                {pro.serviceRadiusInKm}
                <span className="ms-1.5 text-sm font-bold text-white/65">
                  km
                </span>
              </dd>
            </div>

            <div
              className={`col-span-2 flex flex-col justify-between gap-6 rounded-3xl p-5 sm:p-6 lg:col-span-1 ${
                pro.availabilityStatus
                  ? "bg-brand-lime text-brand-ink"
                  : "border border-border bg-card"
              }`}
            >
              <dt
                className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] ${
                  pro.availabilityStatus
                    ? "text-brand-ink/65"
                    : "text-muted-foreground"
                }`}
              >
                <Zap className="size-4" aria-hidden />
                Availability
              </dt>
              <dd className="font-display text-2xl font-extrabold leading-none tracking-[-.03em] sm:text-3xl">
                {pro.availabilityStatus ? "Accepting work" : "Not available"}
              </dd>
            </div>
          </motion.dl>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <SettingsCard
              title="Account"
              description="Your name and sign-in details."
              editing={editing === "account"}
              onEdit={() => setEditing("account")}
              view={
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" value={fullName} />
                  <Field label="Email" value={user.email} />
                </dl>
              }
              edit={
                <div className="space-y-4">
                  <AccountSettingsForm key={user.id} user={account.data} />
                  <Button variant="outline" onPress={() => setEditing(null)}>
                    Close
                  </Button>
                </div>
              }
            />

            <SettingsCard
              title="Verification"
              description="Customers see this on your profile."
              view={
                <div className="space-y-4">
                  <div className="flex items-center gap-4 rounded-2xl bg-muted/50 p-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <ShieldCheck className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Status
                      </p>
                      <span
                        className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${verificationStyle(
                          verificationStatus,
                        )}`}
                      >
                        {verificationLabel}
                      </span>
                    </div>
                  </div>
                  {verificationStatus === "REJECTED" &&
                    pro.verification?.rejectionReason && (
                      <Alert variant="destructive">
                        <CircleAlert className="size-4" />
                        <AlertDescription>
                          {pro.verification.rejectionReason}
                        </AlertDescription>
                      </Alert>
                    )}
                </div>
              }
            />

            <SettingsCard
              className="lg:col-span-2"
              title="Professional profile"
              description="What customers read before they hire you."
              editing={editing === "professional"}
              onEdit={() => setEditing("professional")}
              view={
                <div className="space-y-6">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      About
                    </p>
                    <div className="mt-1">
                      {pro.bio ? (
                        <Bio text={pro.bio} />
                      ) : (
                        <span className="text-muted-foreground">Not added</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Services
                    </p>
                    {pro.serviceCategories.length > 0 ? (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {pro.serviceCategories.map((category) => (
                          <li
                            key={category.id}
                            className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary"
                          >
                            {category.name}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-base font-semibold text-muted-foreground">
                        Not added
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 rounded-2xl bg-muted/50 p-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <Phone className="size-5" aria-hidden />
                    </span>
                    <dl>
                      <Field label="Phone number" value={pro.phone} />
                    </dl>
                  </div>
                </div>
              }
              edit={
                <TechnicianProfileForm
                  key={pro.id}
                  profile={pro}
                  categories={categories.data}
                  onDone={() => setEditing(null)}
                />
              }
            />

            <div className="lg:col-span-2 space-y-6">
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