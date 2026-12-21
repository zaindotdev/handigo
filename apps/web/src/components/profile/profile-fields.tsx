"use client";

import { useState } from "react";
import { LocateFixed, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Address } from "@/mutations/helper";
import { reverseGeocodeAddress } from "@/mutations/geocoding";

export type AddressDraft = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

export const EMPTY_ADDRESS: AddressDraft = {
  street: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
};

export function toAddressDraft(
  address: Address | null | undefined,
): AddressDraft {
  if (!address) return EMPTY_ADDRESS;
  return {
    street: address.street,
    city: address.city,
    state: address.state,
    zipCode: address.zipCode,
    country: address.country,
  };
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function LocationPicker({
  onChange,
  onAddressChange,
}: {
  onChange: (coordinates: Coordinates) => void;
  onAddressChange: (address: AddressDraft) => void;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );

  const [error, setError] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("error");
      return;
    }
    setError(null);
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        onChange({ latitude: coords.latitude, longitude: coords.longitude });
        const result = await reverseGeocodeAddress(
          coords.latitude,
          coords.longitude,
        );
        if (!result.success) {
          setError(
            result.errors.form?.[0] ?? "The address could not be resolved.",
          );
          setStatus("error");
          return;
        }
        onAddressChange(result.data);
        setStatus("done");
      },
      () => {
        setError("Location permission was denied or unavailable.");
        setStatus("error");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-2">
      <Label>Current location</Label>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onPress={locate}
          isDisabled={status === "loading"}
        >
          {status === "loading" ? (
            <Loader2 className="animate-spin" />
          ) : (
            <LocateFixed />
          )}
          {status === "done" ? "Address filled" : "Use current location"}
        </Button>
        <span
          role="status"
          aria-live="polite"
          className="text-small text-muted-foreground"
        >
          {status === "error"
            ? (error ?? "Location was unavailable.")
            : status === "done"
              ? "Review the address below, then save your profile."
              : "Optional"}
        </span>
      </div>
    </div>
  );
}

export function AddressFields({
  value,
  onChange,
}: {
  value: AddressDraft;
  onChange: (address: AddressDraft) => void;
}) {
  const fields: Array<{
    key: keyof AddressDraft;
    label: string;
    autoComplete: string;
  }> = [
    { key: "street", label: "Street address", autoComplete: "street-address" },
    { key: "city", label: "City", autoComplete: "address-level2" },
    { key: "state", label: "State / province", autoComplete: "address-level1" },
    { key: "zipCode", label: "Postal code", autoComplete: "postal-code" },
    { key: "country", label: "Country", autoComplete: "country-name" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field, index) => (
        <div
          key={field.key}
          className={index === 0 ? "space-y-2 sm:col-span-2" : "space-y-2"}
        >
          <Label htmlFor={`address-${field.key}`}>{field.label}</Label>
          <Input
            id={`address-${field.key}`}
            autoComplete={field.autoComplete}
            value={value[field.key]}
            onChange={(event) =>
              onChange({ ...value, [field.key]: event.target.value })
            }
            required
          />
        </div>
      ))}
    </div>
  );
}
