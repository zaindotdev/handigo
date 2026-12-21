import type { ReactNode } from "react";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 border-b border-border pb-7 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-small font-medium text-primary">{eyebrow}</p>
        <h1 className="mt-2 font-heading text-h1 font-semibold">{title}</h1>
        <p className="mt-2 max-w-2xl leading-7 text-muted-foreground">
          {description}
        </p>
      </div>
      {actions}
    </header>
  );
}
