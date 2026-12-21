import type { ReactNode } from "react";
import Image from "next/image";
import {
  BadgeCheck,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Info,
  Star,
  UserRound,
} from "lucide-react";
import { Badge } from "./badge";
import { Card, CardContent, CardHeader } from "./card";
import { cn } from "@/lib/utils";

export function Price({
  amount,
  className,
}: {
  amount: number | string;
  className?: string;
}) {
  return (
    <span
      className={cn("font-sans text-h3 font-semibold tabular-nums", className)}
    >
      PKR {Number(amount).toLocaleString("en-PK")}
    </span>
  );
}

export function Avatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={name}
          fill
          sizes="48px"
          className="object-cover"
        />
      ) : (
        <UserRound aria-hidden="true" className="size-5" />
      )}
    </span>
  );
}

export function Rating({
  value,
  count,
}: {
  value?: number | null;
  count?: number | null;
}) {
  if (value == null || !count)
    return (
      <span className="text-small text-muted-foreground">
        {count === 0 ? "No job reviews yet" : "Ratings not available"}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-small tabular-nums">
      <Star aria-hidden="true" className="size-4 text-primary" />
      <span>{value.toFixed(1)}</span>
      <span className="text-muted-foreground">
        ({count} {count === 1 ? "review" : "reviews"})
      </span>
    </span>
  );
}

const statusIcons = {
  success: CheckCircle2,
  warning: Clock3,
  destructive: CircleAlert,
  info: Info,
  default: Info,
};
export function StatusPill({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: keyof typeof statusIcons;
}) {
  const Icon = statusIcons[tone];
  return (
    <Badge variant={tone}>
      <Icon aria-hidden="true" />
      {children}
    </Badge>
  );
}

export function VerifiedBadge() {
  return (
    <Badge variant="success">
      <BadgeCheck aria-hidden="true" />
      Identity verified
    </Badge>
  );
}

export function UrgencyBadge({ level }: { level?: string | null }) {
  const label = level === "HIGH" ? "High urgency"
    : level === "MEDIUM" ? "Medium urgency"
    : level === "LOW" ? "Low urgency"
    : "Urgency not specified";
  return <StatusPill tone={level === "HIGH" ? "destructive" : "info"}>{label}</StatusPill>;
}

export function StatCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: ReactNode;
  description?: string;
  icon?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <p className="text-small text-muted-foreground">{label}</p>
          {icon && (
            <span aria-hidden="true" className="text-primary">
              {icon}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <p className="font-heading text-h1 font-semibold tabular-nums">
          {value}
        </p>
        {description && (
          <p className="mt-2 text-small text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}
