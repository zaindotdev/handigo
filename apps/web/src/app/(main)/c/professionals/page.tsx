"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  Heading,
  Dialog as AriaDialog,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  CalendarClock,
  CheckCircle2,
  Filter,
  LocateFixed,
  MapPin,
  Phone,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Button, LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/data-state";
import { Rating } from "@/components/ui/marketplace";
import {
  searchTechnicians,
  SearchTechniciansQuery,
} from "@/mutations/technician";
import { getServiceCategories } from "@/mutations/service-category";
import { reverseGeocodeAddress } from "@/mutations/geocoding";

const MotionOverlay = motion.create(ModalOverlay);
const MotionModal = motion.create(Modal);

const EASE = [0.22, 1, 0.36, 1] as const;
const SKELETON_COUNT = 3;
const DISTANCE_UNKNOWN = "Distance unknown";

const DEFAULT_RADIUS = 10;
const RADIUS_OPTIONS = [5, 10, 25, 50];
const EXPERIENCE_OPTIONS = [
  { value: 0, label: "Any" },
  { value: 1, label: "1+ yrs" },
  { value: 3, label: "3+ yrs" },
  { value: 5, label: "5+ yrs" },
  { value: 10, label: "10+ yrs" },
];

type DraftFilters = Pick<
  SearchTechniciansQuery,
  | "serviceCategoryId"
  | "minExperience"
  | "radiusKm"
  | "latitude"
  | "longitude"
  | "available"
>;

type LocationStatus = "loading" | "success" | "error" | "unsupported";

function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`min-h-11 cursor-pointer rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected
          ? "border-brand-ink bg-brand-ink text-white"
          : "border-border bg-card text-foreground hover:border-brand-lime"
      }`}
    >
      {children}
    </button>
  );
}

function SheetLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold uppercase tracking-[.16em] text-muted-foreground">
      {children}
    </p>
  );
}

const ProfessionalsPage = () => {
  const [openSheet, setOpenSheet] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearchTerm, setAppliedSearchTerm] = useState("");
  const [locationStatus, setLocationStatus] =
    useState<LocationStatus>("loading");
  const [resolvedLocation, setResolvedLocation] = useState<{
    key: string;
    address: string | null;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState<SearchTechniciansQuery>({
    available: true,
    minExperience: 0,
    maxExperience: 50,
    serviceCategoryId: "",
    latitude: 0,
    longitude: 0,
    radiusKm: DEFAULT_RADIUS,
  });
  const [draftFilters, setDraftFilters] = useState<DraftFilters>({
    serviceCategoryId: searchQuery.serviceCategoryId,
    minExperience: searchQuery.minExperience,
    radiusKm: searchQuery.radiusKm,
    latitude: searchQuery.latitude,
    longitude: searchQuery.longitude,
    available: searchQuery.available,
  });

  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ["service-categories"],
    queryFn: getServiceCategories,
    retry: false,
  });
  const categories = categoriesData?.success ? categoriesData.data : [];

  useEffect(() => {
    function fetchLocation() {
      if (!navigator.geolocation) {
        setLocationStatus("unsupported");
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setSearchQuery((prev) => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }));
          setLocationStatus("success");
        },
        (error) => {
          // GeolocationPositionError's code/message are inherited getters, so
          // logging the error object directly prints "{}" - read the fields.
          console.error(
            "Error getting current location:",
            error.code,
            error.message,
          );
          setLocationStatus("error");
        },
      );
    }

    fetchLocation();
  }, []);

  const { latitude, longitude } = searchQuery;

  useEffect(() => {
    if (latitude === 0 && longitude === 0) {
      return;
    }

    let isCurrent = true;
    const locationKey = `${latitude}:${longitude}`;

    reverseGeocodeAddress(latitude, longitude)
      .then((result) => {
        if (!isCurrent) return;
        if (!result.success) {
          console.error(
            "Error reverse geocoding current location:",
            result.errors.form?.[0] ?? "The address could not be resolved.",
          );
          setResolvedLocation({ key: locationKey, address: null });
          return;
        }
        setResolvedLocation({
          key: locationKey,
          address: result.data.formattedAddress,
        });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.error("Error reverse geocoding current location:", error);
        setResolvedLocation({ key: locationKey, address: null });
      });

    return () => {
      isCurrent = false;
    };
  }, [latitude, longitude]);

  const {
    data: result,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["professionals", searchQuery],
    queryFn: () => searchTechnicians(searchQuery),
    enabled: locationStatus !== "loading",
  });

  const professionals = result?.success ? result.data : undefined;
  const visibleProfessionals = professionals?.filter((professional) => {
    const query = appliedSearchTerm.trim().toLowerCase();
    if (!query) return true;

    const searchableText = [
      professional.user.firstName,
      professional.user.lastName,
      professional.bio,
      ...(professional.serviceCategories ?? []).map(
        (category) => category.name,
      ),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  });
  const errorMessage = isError
    ? "Network error. Check your connection and try again."
    : result && !result.success
      ? (result.errors.form?.[0] ?? "Something went wrong. Please try again.")
      : undefined;

  // Re-sync the draft with whatever is actually applied whenever the sheet
  // opens, so reopening it doesn't show stale edits from an unsaved attempt.
  useEffect(() => {
    if (!openSheet) return;
    function syncDraftWithSearchQuery() {
      setDraftFilters({
        serviceCategoryId: searchQuery.serviceCategoryId,
        minExperience: searchQuery.minExperience,
        radiusKm: searchQuery.radiusKm,
        latitude: searchQuery.latitude,
        longitude: searchQuery.longitude,
        available: searchQuery.available,
      });
    }

    syncDraftWithSearchQuery();
  }, [openSheet, searchQuery]);

  // Manual override inside the filter sheet, for when auto-detection failed
  // or the user wants to search around a different point.
  const handleCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error("Your browser doesn't support location detection.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDraftFilters((prev) => ({
          ...prev,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }));
        toast.success("Location updated.");
      },
      (error) => {
        console.error(
          "Error getting current location:",
          error.code,
          error.message,
        );
        toast.error("Couldn't get your location. Check browser permissions.");
      },
    );
  }, []);

  const handleApplyFilters = () => {
    setSearchQuery((prev) => ({ ...prev, ...draftFilters }));
    setOpenSheet(false);
  };

  const handleResetFilters = () => {
    setDraftFilters((prev) => ({
      ...prev,
      serviceCategoryId: "",
      minExperience: 0,
      radiusKm: DEFAULT_RADIUS,
      available: true,
    }));
  };

  const hasCustomLocation =
    draftFilters.latitude !== 0 || draftFilters.longitude !== 0;
  const locationKey = `${searchQuery.latitude}:${searchQuery.longitude}`;
  const hasCoordinates =
    searchQuery.latitude !== 0 || searchQuery.longitude !== 0;
  const isResolvingAddress =
    hasCoordinates && resolvedLocation?.key !== locationKey;
  const locationAddress =
    resolvedLocation?.key === locationKey ? resolvedLocation.address : null;

  const activeFilterCount =
    (searchQuery.serviceCategoryId ? 1 : 0) +
    (searchQuery.minExperience > 0 ? 1 : 0) +
    (searchQuery.radiusKm !== DEFAULT_RADIUS ? 1 : 0) +
    (searchQuery.available ? 0 : 1);

  const showLocationNote =
    locationStatus === "error" || locationStatus === "unsupported";
  const settled = locationStatus !== "loading" && !isLoading;

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-[calc(100vh-4rem)] w-full bg-background pb-24">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
              Find a pro
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">
              Nearby pros
            </h1>

            <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card py-1.5 ps-4 pe-1.5">
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
              <p className="truncate text-xs font-semibold">
                {isResolvingAddress
                  ? "Resolving your location..."
                  : (locationAddress ?? "Location address unavailable")}
              </p>
              <button
                type="button"
                onClick={() => setOpenSheet(true)}
                className="min-h-8 shrink-0 cursor-pointer rounded-full bg-brand-lime px-3 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-lime/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Change
              </button>
            </div>
          </motion.header>

          {showLocationNote && (
            <div className="mt-5 flex flex-col items-start gap-3 rounded-3xl border border-dashed border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-muted-foreground">
                {locationStatus === "unsupported"
                  ? "Your browser doesn't support location detection."
                  : "Couldn't get your location."}{" "}
                Results may not be nearby until you set one.
              </p>
              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => setOpenSheet(true)}
              >
                Set location
              </Button>
            </div>
          )}

          {/* Toolbar */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <form
              role="search"
              className="relative block flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                setAppliedSearchTerm(searchTerm);
              }}
            >
              <label className="block">
                <span className="sr-only">
                  Search professionals by name or service
                </span>
                <Search
                  className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    if (event.target.value === "") setAppliedSearchTerm("");
                  }}
                  placeholder="Search by name or service"
                  className="h-12 w-full rounded-full border border-border bg-card ps-11 pe-28 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
                />
              </label>
              <Button
                type="submit"
                className="absolute inset-e-1 top-1/2 h-10 -translate-y-1/2 px-5 text-sm"
              >
                Search
              </Button>
            </form>

            <Button
              variant="outline"
              size="lg"
              className="gap-2"
              onPress={() => setOpenSheet(true)}
            >
              <Filter className="size-4" aria-hidden />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-brand-lime px-2 py-0.5 text-xs font-bold text-brand-ink">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>

          {settled && !errorMessage && visibleProfessionals && (
            <p className="mt-5 text-sm font-medium text-muted-foreground">
              {visibleProfessionals.length}{" "}
              {visibleProfessionals.length === 1
                ? "professional"
                : "professionals"}{" "}
              found
            </p>
          )}

          {/* Loading: mirrors the real grid so nothing jumps once data arrives */}
          {(locationStatus === "loading" || isLoading) && (
            <div
              className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              role="status"
              aria-label="Loading professionals"
            >
              {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-3xl border border-border bg-card p-5"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-12 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-2/3 rounded-full" />
                      <Skeleton className="h-4 w-1/3 rounded-full" />
                    </div>
                  </div>
                  <Skeleton className="mt-5 h-4 w-full rounded-full" />
                  <Skeleton className="mt-2 h-4 w-4/5 rounded-full" />
                  <Skeleton className="mt-5 h-11 w-full rounded-full" />
                </div>
              ))}
            </div>
          )}

          {/* Error: a failure, not an empty result */}
          {settled && errorMessage && (
            <div className="mt-6">
              <ErrorState
                title="Professionals could not load"
                description={errorMessage}
                onRetry={() => {
                  void refetch();
                }}
              />
            </div>
          )}

          {/* Results */}
          {settled && !errorMessage && visibleProfessionals && (
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProfessionals.map((pro, index) => {
                const ratings = pro.ratings ?? [];
                const avgRating =
                  ratings.length > 0
                    ? ratings.reduce((sum, r) => sum + r.rating, 0) /
                      ratings.length
                    : null;
                const distanceLabel =
                  pro.distanceMeters !== null
                    ? `${(pro.distanceMeters / 1000).toFixed(1)} km away`
                    : DISTANCE_UNKNOWN;
                const proCategories = pro.serviceCategories ?? [];
                const initials = `${pro.user.firstName?.[0] ?? ""}${
                  pro.user.lastName?.[0] ?? ""
                }`.toUpperCase();

                return (
                  <motion.li
                    key={pro.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      ease: EASE,
                      delay: Math.min(index, 8) * 0.04,
                    }}
                    className="flex flex-col rounded-3xl border border-border bg-card p-5 transition-colors hover:border-brand-lime sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-display text-sm font-extrabold text-white"
                          aria-hidden
                        >
                          {initials || "?"}
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate font-heading text-lg font-semibold tracking-[-.01em]">
                            {pro.user.firstName} {pro.user.lastName}
                          </h2>
                          <Rating value={avgRating} count={ratings.length} />
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                          pro.availabilityStatus
                            ? "bg-brand-lime text-brand-ink"
                            : "bg-foreground/5 text-muted-foreground"
                        }`}
                      >
                        {pro.availabilityStatus ? "Available" : "Busy"}
                      </span>
                    </div>

                    {proCategories.length > 0 && (
                      <ul className="mt-4 flex flex-wrap gap-1.5">
                        {proCategories.slice(0, 2).map((category) => (
                          <li
                            key={category.name}
                            className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary"
                          >
                            {category.name}
                          </li>
                        ))}
                        {proCategories.length > 2 && (
                          <li className="rounded-full bg-foreground/5 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                            +{proCategories.length - 2}
                          </li>
                        )}
                      </ul>
                    )}

                    <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-primary" aria-hidden />
                        {distanceLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock
                          className="size-3.5 text-primary"
                          aria-hidden
                        />
                        {pro.experienceYears} yrs experience
                      </span>
                    </p>

                    {pro.bio && (
                      <p className="mt-3 line-clamp-2 flex-1 text-sm leading-6 text-muted-foreground">
                        {pro.bio}
                      </p>
                    )}

                    <div className="mt-5 flex gap-2 border-t border-border pt-4">
                      {pro.phone ? (
                        <LinkButton
                          href={`tel:${pro.phone}`}
                          className="flex-1 gap-2"
                        >
                          <Phone className="size-4" aria-hidden />
                          Call
                        </LinkButton>
                      ) : (
                        <Button
                          isDisabled
                          variant="outline"
                          className="flex-1 gap-2"
                        >
                          <Phone className="size-4" aria-hidden />
                          No phone
                        </Button>
                      )}
                      <LinkButton
                        href={`/chats/m/${pro.userId}`}
                        variant="outline"
                        className="flex-1"
                      >
                        Message
                      </LinkButton>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}

          {/* Empty */}
          {settled && !errorMessage && visibleProfessionals?.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div>
                  <p className="font-heading text-lg font-semibold">
                    No matching professionals
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Try a wider distance or fewer filters.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="h-11 rounded-full px-5"
                onPress={() => setOpenSheet(true)}
              >
                Adjust filters
              </Button>
            </div>
          )}
        </div>
      </main>

      {/* Filter bottom sheet */}
      <AnimatePresence>
        {openSheet && (
          <MotionOverlay
            isOpen
            onOpenChange={setOpenSheet}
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
                aria-label="Filter professionals"
                className="flex max-h-[92dvh] flex-col rounded-t-4xl bg-background px-5 pt-3 shadow-2xl outline-none sm:px-6"
              >
                <span
                  className="mx-auto mb-4 block h-1 w-10 shrink-0 rounded-full bg-foreground/15"
                  aria-hidden
                />

                <div className="flex shrink-0 items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">
                      Refine results
                    </p>
                    <Heading
                      slot="title"
                      className="mt-1 font-display text-3xl font-extrabold tracking-[-.04em]"
                    >
                      Filters
                    </Heading>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenSheet(false)}
                    aria-label="Close"
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/5 text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-5" aria-hidden />
                  </button>
                </div>

                <div className="mt-6 flex-1 space-y-7 overflow-y-auto pb-2">
                  <section aria-label="Service category">
                    <SheetLabel>Service</SheetLabel>
                    <div className="mt-3">
                      <Select
                        aria-label="Service category"
                        selectedKey={draftFilters.serviceCategoryId || "all"}
                        onSelectionChange={(key) =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            serviceCategoryId: key === "all" ? "" : String(key),
                          }))
                        }
                        isDisabled={categoriesLoading}
                        className="w-full scrollbar-thin scrollbar-track-transparent scrollbar-thumb-foreground/10 hover:scrollbar-thumb-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <SelectTrigger className="h-11 w-full rounded-full border border-border px-5 text-sm font-semibold">
                          <SelectValue>
                            {({ isPlaceholder, defaultChildren }) =>
                              isPlaceholder
                                ? categoriesLoading
                                  ? "Loading services…"
                                  : "All services"
                                : defaultChildren
                            }
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem id="all">All services</SelectItem>
                          {categories.map((category) => (
                            <SelectItem key={category.id} id={category.id}>
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </section>

                  <section aria-label="Minimum experience">
                    <SheetLabel>Experience</SheetLabel>
                    <div
                      role="radiogroup"
                      aria-label="Minimum experience"
                      className="mt-3 flex flex-wrap gap-2"
                    >
                      {EXPERIENCE_OPTIONS.map((option) => (
                        <Choice
                          key={option.value}
                          selected={draftFilters.minExperience === option.value}
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              minExperience: option.value,
                            }))
                          }
                        >
                          {option.label}
                        </Choice>
                      ))}
                    </div>
                  </section>

                  <section aria-label="Maximum distance">
                    <SheetLabel>Distance</SheetLabel>
                    <div
                      role="radiogroup"
                      aria-label="Maximum distance"
                      className="mt-3 flex flex-wrap gap-2"
                    >
                      {RADIUS_OPTIONS.map((km) => (
                        <Choice
                          key={km}
                          selected={draftFilters.radiusKm === km}
                          onClick={() =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              radiusKm: km,
                            }))
                          }
                        >
                          {km} km
                        </Choice>
                      ))}
                    </div>
                  </section>

                  <section aria-label="Location">
                    <SheetLabel>Location</SheetLabel>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <Button
                        variant="outline"
                        className="gap-2"
                        onPress={handleCurrentLocation}
                      >
                        <LocateFixed className="size-4" aria-hidden />
                        Use current location
                      </Button>
                      {hasCustomLocation && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                          <CheckCircle2 className="size-4" aria-hidden />
                          Location set
                        </span>
                      )}
                    </div>
                  </section>

                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
                    <label
                      htmlFor="available-only"
                      className="text-sm font-semibold"
                    >
                      Only show available now
                    </label>
                    <Switch
                      id="available-only"
                      isSelected={draftFilters.available}
                      onChange={(checked) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          available: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex shrink-0 gap-2 border-t border-border pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
                  <Button variant="outline" onPress={handleResetFilters}>
                    Reset
                  </Button>
                  <Button
                    size="lg"
                    className="flex-1"
                    onPress={handleApplyFilters}
                  >
                    Show results
                  </Button>
                </div>
              </AriaDialog>
            </MotionModal>
          </MotionOverlay>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};

export default ProfessionalsPage;
