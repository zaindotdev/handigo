"use client";

import type { ReactNode } from "react";
import { MapPin } from "lucide-react";
import { Badge } from "./badge";
import { Checkbox } from "./checkbox";
import { Avatar, Price, Rating, VerifiedBadge } from "./marketplace";
import { cn } from "@/lib/utils";

export interface OfferCardProps {
  name: string;
  amount: number | string;
  avatar?: string | null;
  verified?: boolean;
  rating?: number | null;
  reviewCount?: number | null;
  distanceKm?: number | null;
  message?: string | null;
  bestPrice?: boolean;
  topRated?: boolean;
  selected?: boolean;
  compareDisabled?: boolean;
  onCompareChange?: (selected: boolean) => void;
  actions?: ReactNode;
}

export function OfferCard({
  name,
  amount,
  avatar,
  verified,
  rating,
  reviewCount,
  distanceKm,
  message,
  bestPrice,
  topRated,
  selected,
  compareDisabled,
  onCompareChange,
  actions,
}: OfferCardProps) {
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-5 rounded-lg border border-border bg-surface p-5 transition-colors duration-150 ease-standard",
        selected && "border-primary bg-primary-soft",
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar name={name} src={avatar} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-heading text-h3 font-semibold">
            {name}
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {verified && <VerifiedBadge />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Rating value={rating} count={reviewCount} />
        {distanceKm != null && (
          <span className="inline-flex items-center gap-1 text-small text-muted-foreground">
            <MapPin aria-hidden="true" className="size-4" />
            {distanceKm.toLocaleString("en-PK", {
              maximumFractionDigits: 1,
            })}{" "}
            km away
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Price amount={amount} />
        <div className="flex flex-wrap gap-2">
          {bestPrice && <Badge variant="highlight">Best price</Badge>}
          {topRated && <Badge variant="highlight">Top rated</Badge>}
        </div>
      </div>
      {message && (
        <p className="break-words text-small text-muted-foreground">
          {message}
        </p>
      )}
      {onCompareChange && (
        <Checkbox
          isSelected={selected}
          isDisabled={compareDisabled}
          onChange={onCompareChange}
          aria-label={`Compare offer from ${name}`}
          className="w-auto justify-start gap-2"
        >
          <span className="text-small">Compare offer</span>
        </Checkbox>
      )}
      {actions && <div className="mt-auto flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}
