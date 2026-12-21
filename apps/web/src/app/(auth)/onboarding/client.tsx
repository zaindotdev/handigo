"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { toast } from "sonner";

import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button, LinkButton } from "@/components/ui/button";
import { ServiceCategoryMultiSelect } from "@/components/service-requests/service-category-multi-select";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Loader2,
  LocateFixed,
  RotateCw,
  ShieldCheck,
  Tags,
  Upload,
  type LucideIcon,
} from "lucide-react";

import { GetMeQuery, UpdateAccountMutation } from "@/mutations/auth";
import {
  createCustomerProfile,
  getCustomerProfile,
  type CustomerProfile,
} from "@/mutations/customer";
import {
  createTechnicianProfile,
  getTechnicianProfile,
  submitTechnicianVerification,
  type TechnicianProfile,
} from "@/mutations/technician";
import {
  getServiceCategories,
  type ServiceCategory,
} from "@/mutations/service-category";
import type { Address, MutationResult } from "@/mutations/helper";
import { reverseGeocodeAddress } from "@/mutations/geocoding";

const EASE = [0.22, 1, 0.36, 1] as const;

const inputClass = "h-12 rounded-full px-5";
const textareaClass = "rounded-3xl px-5 py-3";
const primaryBtn = "h-12 rounded-full px-6";
const ghostBtn = "size-12 shrink-0 rounded-full p-0";

// ---------------------------------------------------------------------------
// Shared form shapes
// ---------------------------------------------------------------------------

type AddressDraft = Omit<Address, "createdAt" | "updatedAt">;

const EMPTY_ADDRESS: AddressDraft = {
  street: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
};

const BIO_MIN_LENGTH = 20;

// The Address type carries createdAt/updatedAt because it is also returned
// from the API as a nested resource, but the backend fills those in on
// create, so cast the draft rather than fabricate timestamps here.
function toAddress(draft: AddressDraft): Address {
  return draft as Address;
}

type LatLng = { latitude: number; longitude: number };

function useGeolocation() {
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<"idle" | "locating">("idle");

  const locate = (onAddress: (address: AddressDraft) => void) => {
    const retry = () => locate(onAddress);

    const fail = (message: string) => {
      toast.error(message, { action: { label: "Try again", onClick: retry } });
      setStatus("idle");
    };

    if (!navigator.geolocation) {
      toast.error(
        "Location is not supported by this browser. Fill in your address by hand.",
      );
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coordinates = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(coordinates);
        const result = await reverseGeocodeAddress(
          coordinates.latitude,
          coordinates.longitude,
        );
        if (!result.success) {
          fail(result.errors.form?.[0] ?? "The address could not be resolved.");
          return;
        }
        onAddress(result.data);
        setStatus("idle");
      },
      () => fail("Location permission was denied or unavailable."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return { coords, status, locate };
}

// ---------------------------------------------------------------------------
// Step definitions
// ---------------------------------------------------------------------------

type StepMeta = {
  label: string;
  title: string;
  accent: string;
  hint: string;
};

const CUSTOMER_STEPS: StepMeta[] = [
  {
    label: "Contact",
    title: "How do we",
    accent: "reach you?",
    hint: "Pros use your number to confirm the job.",
  },
  {
    label: "Address",
    title: "Where do you",
    accent: "need pros?",
    hint: "Add your address so we can match you with people nearby.",
  },
];

const TECHNICIAN_STEPS: StepMeta[] = [
  {
    label: "Profile",
    title: "Set up your",
    accent: "profile.",
    hint: "Tell customers what you do and how far you travel.",
  },
  {
    label: "Address",
    title: "Where do you",
    accent: "work from?",
    hint: "This sets the centre of your service area.",
  },
  {
    label: "Verify",
    title: "Verify your",
    accent: "identity.",
    hint: "Verified pros win more work.",
  },
];

type StepProps = {
  step: number;
  setStep: (step: number) => void;
};

// ---------------------------------------------------------------------------
// Error and empty states
// ---------------------------------------------------------------------------

type StateAction = {
  label: string;
  onClick?: () => void;
  href?: string;
  loading?: boolean;
};

function StateCard({
  icon: Icon,
  title,
  description,
  primary,
  secondary,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  primary: StateAction;
  secondary?: StateAction;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      role="alert"
      className="rounded-3xl bg-brand-ink p-6 text-white sm:p-10"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
        <Icon className="size-7" strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="mt-6 text-balance font-display text-3xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl">
        {title}
      </h2>
      <p className="mt-4 max-w-md text-pretty leading-7 text-white/70">
        {description}
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        {primary.href ? (
          <LinkButton
            href={primary.href}
            variant="on-dark"
            size="lg"
            className="rounded-full"
          >
            {primary.label}
          </LinkButton>
        ) : (
          <Button
            type="button"
            variant="on-dark"
            size="lg"
            className="gap-2 rounded-full"
            onClick={primary.onClick}
            isDisabled={primary.loading}
          >
            <RotateCw
              className={`size-4 ${primary.loading ? "animate-spin" : ""}`}
              aria-hidden
            />
            {primary.label}
          </Button>
        )}

        {secondary &&
          (secondary.href ? (
            <Link
              href={secondary.href}
              className="inline-flex min-h-12 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:border-brand-lime hover:text-brand-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {secondary.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={secondary.onClick}
              className="inline-flex min-h-12 cursor-pointer items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:border-brand-lime hover:text-brand-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {secondary.label}
            </button>
          ))}
      </div>
    </motion.div>
  );
}

function InlineState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  loading,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  loading?: boolean;
}) {
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-background/60 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
          <Icon className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-heading text-base font-semibold text-brand-ink">
            {title}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 shrink-0 gap-2 rounded-full px-5"
        onClick={onAction}
        isDisabled={loading}
      >
        <RotateCw
          className={`size-4 ${loading ? "animate-spin" : ""}`}
          aria-hidden
        />
        {actionLabel}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Topbar and bottom step bar
// ---------------------------------------------------------------------------

function Topbar() {
  return (
    <header className="pointer-events-none fixed top-0 z-40 w-full px-3 pt-3 sm:px-4">
      <div className="pointer-events-auto mx-auto flex h-14 w-fit items-center rounded-full border border-border bg-background/85 px-6 shadow-lg backdrop-blur-xl sm:h-16 sm:px-8">
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="font-display text-xl font-extrabold tracking-[-.04em] text-foreground">
            Handigo<span className="text-primary">.</span>
          </span>
        </Link>
      </div>
    </header>
  );
}

function StepBar({
  steps,
  current,
  loading,
}: {
  steps: StepMeta[];
  current: number;
  loading: boolean;
}) {
  if (steps.length === 0 && !loading) return null;

  return (
    <nav
      aria-label="Onboarding progress"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      {/* Full-width progress line */}
      <div className="absolute inset-x-0 top-0 h-1 bg-foreground/10" aria-hidden>
        <motion.div
          className="h-full origin-left bg-primary"
          initial={false}
          animate={{
            scaleX: steps.length > 0 ? current / steps.length : 0,
          }}
          transition={{ duration: 0.5, ease: EASE }}
        />
      </div>

      {steps.length === 0 ? (
        <div className="grid grid-cols-3 gap-2 px-4 py-4 sm:px-8" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-10 animate-pulse rounded-full bg-foreground/10"
            />
          ))}
        </div>
      ) : (
        <ol
          className="grid w-full"
          style={{
            gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
          }}
        >
          {steps.map((s, index) => {
            const n = index + 1;
            const done = n < current;
            const active = n === current;

            return (
              <li
                key={s.label}
                aria-current={active ? "step" : undefined}
                className="flex items-center justify-center gap-3 px-2 py-4 sm:px-6"
              >
                <motion.span
                  initial={false}
                  animate={{ scale: active ? 1.08 : 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 26 }}
                  className={[
                    "flex size-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-extrabold transition-colors duration-300",
                    done
                      ? "bg-brand-lime text-brand-ink"
                      : active
                        ? "bg-primary text-primary-foreground"
                        : "bg-foreground/5 text-foreground/50",
                  ].join(" ")}
                >
                  {done ? <Check className="size-4" strokeWidth={3} /> : n}
                </motion.span>

                <span
                  className={[
                    "truncate text-sm font-semibold transition-colors",
                    active ? "inline" : "hidden sm:inline",
                    active
                      ? "text-foreground"
                      : done
                        ? "text-foreground/70"
                        : "text-foreground/40",
                  ].join(" ")}
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

export const OnboardingClient = () => {
  const router = useRouter();
  const [step, setStep] = useState(1);

  const {
    data: me,
    isLoading: meLoading,
    isFetching: meFetching,
    refetch: refetchMe,
  } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
    retry: false,
  });

  const role = me?.success ? me.data.role : undefined;

  const { data: profile, isLoading: profileLoading } = useQuery<
    MutationResult<CustomerProfile> | MutationResult<TechnicianProfile>
  >({
    queryKey: ["profile", role],
    queryFn: () =>
      role === "CUSTOMER" ? getCustomerProfile() : getTechnicianProfile(),
    enabled: !!role,
    retry: false,
  });

  useEffect(() => {
    if (!me?.success || !role || profileLoading) return;
    if (profile?.success) {
      router.push(role === "CUSTOMER" ? "/c/feed" : "/t/dashboard");
    }
  }, [me, role, profile, profileLoading, router]);

  const stillDeciding = meLoading || (!!role && profileLoading);

  const steps =
    role === "CUSTOMER"
      ? CUSTOMER_STEPS
      : role === "TECHNICIAN"
        ? TECHNICIAN_STEPS
        : [];
  const meta = steps[step - 1];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full bg-brand-paper">
        <Topbar />

        <main className="mx-auto w-full max-w-2xl px-4 pb-36 pt-28 sm:px-6 sm:pt-36">
          {stillDeciding ? (
            <ProfileSkeleton />
          ) : role === "CUSTOMER" || role === "TECHNICIAN" ? (
            <>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                Account setup
              </p>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <h1 className="mt-3 text-balance font-display text-5xl font-extrabold leading-[.92] tracking-[-.04em] text-brand-ink sm:text-7xl">
                    {meta?.title}{" "}
                    <span className="text-primary">{meta?.accent}</span>
                  </h1>
                  <p className="mt-5 max-w-md text-pretty leading-7 text-muted-foreground">
                    {meta?.hint}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-10">
                {role === "CUSTOMER" ? (
                  <CustomerOnboarding step={step} setStep={setStep} />
                ) : (
                  <TechnicianOnboarding step={step} setStep={setStep} />
                )}
              </div>
            </>
          ) : (
            <StateCard
              icon={CircleAlert}
              title="We couldn't load your account."
              description="Something went wrong while checking your account type. Try again, or log in once more to continue setting up."
              primary={{
                label: "Try again",
                onClick: () => refetchMe(),
                loading: meFetching,
              }}
              secondary={{ label: "Back to log in", href: "/login" }}
            />
          )}
        </main>

        <StepBar steps={steps} current={step} loading={stillDeciding} />
      </div>
    </MotionConfig>
  );
};

const ProfileSkeleton = () => (
  <div className="animate-pulse space-y-5" aria-hidden>
    <div className="h-4 w-32 rounded-full bg-foreground/10" />
    <div className="h-16 w-3/4 rounded-3xl bg-foreground/10" />
    <div className="mt-10 space-y-4">
      <div className="h-12 rounded-full bg-foreground/10" />
      <div className="h-12 rounded-full bg-foreground/10" />
      <div className="h-12 rounded-full bg-foreground/10" />
    </div>
  </div>
);

const StepPanel = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, x: 32 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -32 }}
    transition={{ duration: 0.3, ease: EASE }}
  >
    {children}
  </motion.div>
);

// ---------------------------------------------------------------------------
// Customer onboarding: two steps
// ---------------------------------------------------------------------------

const CustomerOnboarding = ({ step, setStep }: StepProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { coords, status: geoStatus, locate } = useGeolocation();

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState<AddressDraft>(EMPTY_ADDRESS);

  const mutation = useMutation({
    mutationFn: () =>
      createCustomerProfile({
        phone,
        address: toAddress(address),
        location: coords ?? undefined,
      }),
    onSuccess: async (result) => {
      if (!result.success) {
        toast.error(
          result.errors.form?.[0] ?? "Something went wrong. Please try again.",
          { action: { label: "Try again", onClick: () => mutation.mutate() } },
        );
        return;
      }
      await UpdateAccountMutation({ hadOnboarded: true });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      toast.success("Your customer profile is ready.");
      router.push("/c/feed");
    },
    onError: () =>
      toast.error("Something went wrong. Please try again.", {
        action: { label: "Try again", onClick: () => mutation.mutate() },
      }),
  });

  const canContinue = phone.trim().length > 0;
  const canSubmit = !!(address.street && address.city && address.country);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 1) {
          if (canContinue) setStep(2);
          return;
        }
        if (canSubmit) mutation.mutate();
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {step === 1 && (
          <StepPanel key="customer-1">
            <FieldSet>
              <FieldGroup className="gap-4">
                <Field className="gap-2">
                  <FieldLabel htmlFor="phone">Phone number</FieldLabel>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="03xx xxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputClass}
                    required
                  />
                </Field>

                <Button
                  type="submit"
                  size="lg"
                  isDisabled={!canContinue}
                  className={`${primaryBtn} w-full gap-2`}
                >
                  Continue <ArrowRight className="size-5" aria-hidden />
                </Button>
              </FieldGroup>
            </FieldSet>
          </StepPanel>
        )}

        {step === 2 && (
          <StepPanel key="customer-2">
            <FieldSet>
              <FieldGroup className="gap-4">
                <AddressFields value={address} onChange={setAddress} />

                <LocationField
                  coords={coords}
                  status={geoStatus}
                  onLocate={() => locate(setAddress)}
                />

                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className={ghostBtn}
                    aria-label="Back"
                  >
                    <ArrowLeft className="size-5" aria-hidden />
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    isDisabled={!canSubmit || mutation.isPending}
                    className={`${primaryBtn} flex-1`}
                  >
                    {mutation.isPending ? "Saving…" : "Finish setup"}
                  </Button>
                </div>
              </FieldGroup>
            </FieldSet>
          </StepPanel>
        )}
      </AnimatePresence>
    </form>
  );
};

// ---------------------------------------------------------------------------
// Technician onboarding: profile, address, verification
// ---------------------------------------------------------------------------

type TechnicianDraft = {
  bio: string;
  experienceYears: string;
  serviceRadiusInKm: string;
  availabilityStatus: boolean;
  address: AddressDraft;
  serviceCategoryIds: string[];
};

const EMPTY_TECHNICIAN_DRAFT: TechnicianDraft = {
  bio: "",
  experienceYears: "",
  serviceRadiusInKm: "",
  availabilityStatus: true,
  address: EMPTY_ADDRESS,
  serviceCategoryIds: [],
};

const TechnicianOnboarding = ({ step, setStep }: StepProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { coords, status: geoStatus, locate } = useGeolocation();

  const [draft, setDraft] = useState<TechnicianDraft>(EMPTY_TECHNICIAN_DRAFT);
  const [cnicFront, setCnicFront] = useState<File | null>(null);
  const [cnicBack, setCnicBack] = useState<File | null>(null);

  const {
    data: categoriesResult,
    isLoading: categoriesLoading,
    isFetching: categoriesFetching,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["service-categories"],
    queryFn: getServiceCategories,
    retry: false,
  });

  const categories: ServiceCategory[] = categoriesResult?.success
    ? categoriesResult.data
    : [];

  const categoriesFailed =
    !categoriesLoading &&
    (categoriesError || categoriesResult?.success === false);
  const categoriesEmpty =
    !categoriesLoading && !categoriesFailed && categories.length === 0;

  const profileMutation = useMutation({
    mutationFn: () =>
      createTechnicianProfile({
        bio: draft.bio,
        experienceYears: Number(draft.experienceYears),
        serviceRadiusInKm: Number(draft.serviceRadiusInKm),
        availabilityStatus: draft.availabilityStatus,
        address: toAddress(draft.address),
        currentLocation: coords ?? undefined,
        serviceIds: draft.serviceCategoryIds,
      }),
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(
          result.errors.form?.[0] ?? "Something went wrong. Please try again.",
          {
            action: {
              label: "Try again",
              onClick: () => profileMutation.mutate(),
            },
          },
        );
        return;
      }
      // No invalidateQueries here. A saved profile should not trigger the
      // redirect until verification is submitted too.
      setStep(3);
    },
    onError: () =>
      toast.error("Something went wrong. Please try again.", {
        action: { label: "Try again", onClick: () => profileMutation.mutate() },
      }),
  });

  // The backend accepts an array under a single "documents" field, so both
  // images go up together in one call.
  const verificationMutation = useMutation({
    mutationFn: (files: File[]) => submitTechnicianVerification(files),
    onSuccess: async (result, files) => {
      if (!result.success) {
        toast.error(
          result.errors.form?.[0] ?? "Something went wrong. Please try again.",
          {
            action: {
              label: "Try again",
              onClick: () => verificationMutation.mutate(files),
            },
          },
        );
        return;
      }
      await UpdateAccountMutation({ hadOnboarded: true });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      toast.success("Profile submitted for verification.");
      router.push("/t/dashboard");
    },
    onError: (_error, files) =>
      toast.error("Something went wrong. Please try again.", {
        action: {
          label: "Try again",
          onClick: () => verificationMutation.mutate(files),
        },
      }),
  });

  const canContinueStep1 =
    draft.bio.trim().length >= BIO_MIN_LENGTH &&
    draft.experienceYears.length > 0 &&
    draft.serviceRadiusInKm.length > 0 &&
    draft.serviceCategoryIds.length > 0;

  const canSubmitStep2 = !!(
    draft.address.street &&
    draft.address.city &&
    draft.address.country
  );

  const canVerify = !!cnicFront && !!cnicBack;

  const handleVerify = () => {
    if (!cnicFront || !cnicBack) return;
    verificationMutation.mutate([cnicFront, cnicBack]);
  };

  const toggleCategory = (id: string) => {
    setDraft((d) => ({
      ...d,
      serviceCategoryIds: d.serviceCategoryIds.includes(id)
        ? d.serviceCategoryIds.filter((c) => c !== id)
        : [...d.serviceCategoryIds, id],
    }));
  };

  const bioLength = draft.bio.trim().length;
  const bioShort = draft.bio.length > 0 && bioLength < BIO_MIN_LENGTH;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === 1 && (
        <StepPanel key="tech-1">
          <FieldSet>
            <FieldGroup className="gap-4">
              <Field className="gap-2">
                <FieldLabel htmlFor="bio">Bio</FieldLabel>
                <Textarea
                  id="bio"
                  placeholder="Tell customers about your experience and specialties"
                  rows={4}
                  value={draft.bio}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, bio: e.target.value }))
                  }
                  className={textareaClass}
                />
                <FieldDescription
                  className={bioShort ? "text-danger-strong" : undefined}
                >
                  {bioLength}/{BIO_MIN_LENGTH} characters minimum
                </FieldDescription>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field className="gap-2">
                  <FieldLabel htmlFor="experienceYears">
                    Years of experience
                  </FieldLabel>
                  <Input
                    id="experienceYears"
                    type="number"
                    min={0}
                    value={draft.experienceYears}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        experienceYears: e.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field className="gap-2">
                  <FieldLabel htmlFor="serviceRadiusInKm">
                    Service radius (km)
                  </FieldLabel>
                  <Input
                    id="serviceRadiusInKm"
                    type="number"
                    min={0}
                    value={draft.serviceRadiusInKm}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        serviceRadiusInKm: e.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field className="gap-2">
                <FieldLabel>Service categories</FieldLabel>
                {categoriesFailed ? (
                  <InlineState
                    icon={CircleAlert}
                    title="Couldn't load categories"
                    description="Check your connection and try again. You need at least one category to continue."
                    actionLabel="Try again"
                    onAction={() => refetchCategories()}
                    loading={categoriesFetching}
                  />
                ) : categoriesEmpty ? (
                  <InlineState
                    icon={Tags}
                    title="No categories available yet"
                    description="We couldn't find any service categories. Reload to check again."
                    actionLabel="Reload"
                    onAction={() => refetchCategories()}
                    loading={categoriesFetching}
                  />
                ) : (
                  <>
                    <ServiceCategoryMultiSelect
                      categories={categories}
                      loading={categoriesLoading}
                      selectedIds={draft.serviceCategoryIds}
                      onToggle={toggleCategory}
                    />
                    {draft.serviceCategoryIds.length === 0 && (
                      <FieldDescription>
                        Pick at least one category customers can find you under.
                      </FieldDescription>
                    )}
                  </>
                )}
              </Field>

              <Field
                orientation="horizontal"
                className="items-center gap-3 rounded-3xl border border-border bg-background/60 p-4"
              >
                <Switch
                  id="availabilityStatus"
                  isSelected={draft.availabilityStatus}
                  onChange={(checked) =>
                    setDraft((d) => ({ ...d, availabilityStatus: checked }))
                  }
                />
                <FieldLabel
                  htmlFor="availabilityStatus"
                  className="font-normal"
                >
                  Available for new jobs right away
                </FieldLabel>
              </Field>

              <Button
                type="button"
                size="lg"
                onClick={() => setStep(2)}
                isDisabled={!canContinueStep1}
                className={`${primaryBtn} w-full gap-2`}
              >
                Continue to address{" "}
                <ArrowRight className="size-5" aria-hidden />
              </Button>
            </FieldGroup>
          </FieldSet>
        </StepPanel>
      )}

      {step === 2 && (
        <StepPanel key="tech-2">
          <FieldSet>
            <FieldGroup className="gap-4">
              <AddressFields
                value={draft.address}
                onChange={(address) => setDraft((d) => ({ ...d, address }))}
              />

              <LocationField
                coords={coords}
                status={geoStatus}
                onLocate={() =>
                  locate((address) =>
                    setDraft((current) => ({ ...current, address })),
                  )
                }
              />

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  className={ghostBtn}
                  aria-label="Back"
                >
                  <ArrowLeft className="size-5" aria-hidden />
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => profileMutation.mutate()}
                  isDisabled={!canSubmitStep2 || profileMutation.isPending}
                  className={`${primaryBtn} flex-1`}
                >
                  {profileMutation.isPending
                    ? "Saving…"
                    : "Continue to verification"}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </StepPanel>
      )}

      {step === 3 && (
        <StepPanel key="tech-3">
          <FieldSet>
            <FieldGroup className="gap-4">
              <div className="flex items-start gap-3 rounded-3xl bg-brand-ink p-5 text-white">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  <ShieldCheck className="size-5" aria-hidden />
                </span>
                <p className="pt-1 text-sm leading-6 text-white/75">
                  Upload clear photos of both sides of your CNIC or national ID
                  card. This helps customers trust who they&apos;re booking.
                </p>
              </div>

              <DocumentUpload
                label="CNIC front"
                file={cnicFront}
                onChange={setCnicFront}
              />
              <DocumentUpload
                label="CNIC back"
                file={cnicBack}
                onChange={setCnicBack}
              />

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                  className={ghostBtn}
                  aria-label="Back"
                >
                  <ArrowLeft className="size-5" aria-hidden />
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={handleVerify}
                  isDisabled={!canVerify || verificationMutation.isPending}
                  className={`${primaryBtn} flex-1`}
                >
                  {verificationMutation.isPending
                    ? "Submitting…"
                    : "Submit for verification"}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </StepPanel>
      )}
    </AnimatePresence>
  );
};

// ---------------------------------------------------------------------------
// Shared subcomponents
// ---------------------------------------------------------------------------

const LocationField = ({
  coords,
  status,
  onLocate,
}: {
  coords: LatLng | null;
  status: "idle" | "locating";
  onLocate: () => void;
}) => (
  <Field className="gap-2">
    <FieldLabel>Current location</FieldLabel>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-background/60 p-3 ps-5">
      <span className="font-mono text-sm text-muted-foreground">
        {coords
          ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
          : "Not shared yet"}
      </span>
      <Button
        type="button"
        variant="outline"
        onClick={onLocate}
        isDisabled={status === "locating"}
        className="h-11 gap-2 rounded-full px-5"
      >
        {status === "locating" ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <LocateFixed className="size-4" aria-hidden />
        )}
        {status === "locating"
          ? "Locating…"
          : coords
            ? "Update"
            : "Use my location"}
      </Button>
    </div>
  </Field>
);

const AddressFields = ({
  value,
  onChange,
}: {
  value: AddressDraft;
  onChange: (address: AddressDraft) => void;
}) => (
  <>
    <Field className="gap-2">
      <FieldLabel htmlFor="street">Street</FieldLabel>
      <Input
        id="street"
        value={value.street}
        onChange={(e) => onChange({ ...value, street: e.target.value })}
        className={inputClass}
      />
    </Field>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field className="gap-2">
        <FieldLabel htmlFor="city">City</FieldLabel>
        <Input
          id="city"
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field className="gap-2">
        <FieldLabel htmlFor="state">State / Province</FieldLabel>
        <Input
          id="state"
          value={value.state}
          onChange={(e) => onChange({ ...value, state: e.target.value })}
          className={inputClass}
        />
      </Field>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field className="gap-2">
        <FieldLabel htmlFor="zipCode">Postal code</FieldLabel>
        <Input
          id="zipCode"
          value={value.zipCode}
          onChange={(e) => onChange({ ...value, zipCode: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field className="gap-2">
        <FieldLabel htmlFor="country">Country</FieldLabel>
        <Input
          id="country"
          value={value.country}
          onChange={(e) => onChange({ ...value, country: e.target.value })}
          className={inputClass}
        />
      </Field>
    </div>
  </>
);

const DocumentUpload = ({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) => {
  const inputId = `upload-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <Field className="gap-2">
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <motion.label
        htmlFor={inputId}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-3xl border px-4 py-4 text-sm transition-colors ${
          file
            ? "border-primary bg-primary/5 text-foreground"
            : "border-dashed border-border bg-background/60 text-muted-foreground hover:border-primary"
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
            {file ? (
              <Check className="size-4" strokeWidth={3} />
            ) : (
              <Upload className="size-4" />
            )}
          </span>
          <span className="truncate">{file ? file.name : "Choose a file"}</span>
        </span>
        {file && (
          <span className="shrink-0 text-xs font-semibold text-primary">
            Replace
          </span>
        )}
      </motion.label      >
      <Input
        id={inputId}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </Field>
  );
};