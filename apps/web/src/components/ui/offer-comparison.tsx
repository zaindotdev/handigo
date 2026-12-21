"use client";

import { useState } from "react";
import { OfferCard, type OfferCardProps } from "./offer-card";
import { Button } from "./button";
import { Label } from "./label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

export function OfferComparison({
  offers,
}: {
  offers: Array<OfferCardProps & { id: string }>;
}) {
  const [sort, setSort] = useState("price");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const comparable = offers.filter((offer) => selected.has(offer.id));
  const hasRatings = offers.some(
    (offer) => offer.rating != null && Boolean(offer.reviewCount),
  );
  const hasDistances = offers.some((offer) => offer.distanceKm != null);
  const sorted = [...offers].sort((a, b) =>
    sort === "rating"
      ? (b.reviewCount ? (b.rating ?? -1) : -1) -
        (a.reviewCount ? (a.rating ?? -1) : -1)
      : sort === "distance"
        ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
        : Number(a.amount) - Number(b.amount),
  );
  return (
    <section aria-label="Offer comparison" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-h2 font-semibold">
            Compare your offers
          </h2>
          <p className="mt-2 text-small text-muted-foreground">
            Choose up to three offers to compare. Prices are in PKR.
          </p>
        </div>
        <Select
          aria-label="Sort offers"
          value={sort}
          onChange={(value) => setSort(String(value))}
        >
          <Label>Sort offers</Label>
          <SelectTrigger className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem id="price">Lowest price</SelectItem>
            {hasRatings && <SelectItem id="rating">Highest rating</SelectItem>}
            {hasDistances && (
              <SelectItem id="distance">Nearest first</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>
      {comparable.length > 0 && (
        <section
          aria-label="Selected offers"
          className="space-y-4 rounded-xl border border-primary bg-primary-soft p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              role="status"
              aria-live="polite"
              className="text-small font-semibold text-primary"
            >
              {comparable.length} of 3 offers selected
            </p>
            <Button variant="ghost" onPress={() => setSelected(new Set())}>
              Clear comparison
            </Button>
          </div>
          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]">
            {comparable.map((offer) => (
              <OfferCard
                key={offer.id}
                {...offer}
                selected
                onCompareChange={() =>
                  setSelected((current) => {
                    const next = new Set(current);
                    next.delete(offer.id);
                    return next;
                  })
                }
              />
            ))}
          </div>
        </section>
      )}
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]">
        {sorted.map((offer) => (
          <OfferCard
            key={offer.id}
            {...offer}
            selected={selected.has(offer.id)}
            compareDisabled={comparable.length >= 3 && !selected.has(offer.id)}
            onCompareChange={(checked) =>
              setSelected((current) => {
                const next = new Set(current);
                if (checked) next.add(offer.id);
                else next.delete(offer.id);
                return next;
              })
            }
          />
        ))}
      </div>
    </section>
  );
}
