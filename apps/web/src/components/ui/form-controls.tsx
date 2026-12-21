"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  Radio,
  RadioGroup,
  Label as AriaLabel,
  Text,
} from "react-aria-components";
import { Input } from "./input";
import { Label } from "./label";

export function RadioOptions({
  label,
  options,
  value,
  onChange,
  isDisabled,
}: {
  label: string;
  options: Array<{ value: string; label: string; description?: string }>;
  value?: string;
  onChange?: (value: string) => void;
  isDisabled?: boolean;
}) {
  return (
    <RadioGroup
      value={value}
      onChange={onChange}
      isDisabled={isDisabled}
      className="space-y-3"
    >
      <AriaLabel className="text-small font-semibold">{label}</AriaLabel>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-input-border bg-surface px-4 py-3 transition-colors duration-150 data-selected:border-primary data-selected:bg-primary-soft data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:opacity-50"
          >
            {({ isSelected }) => (
              <>
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border border-input-border"
                >
                  {isSelected && (
                    <span className="size-3 rounded-full bg-primary" />
                  )}
                </span>
                <span>
                  <span className="block text-small font-medium">
                    {option.label}
                  </span>
                  {option.description && (
                    <span className="mt-1 block text-small text-muted-foreground">
                      {option.description}
                    </span>
                  )}
                </span>
              </>
            )}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}

export function UploadField({
  id,
  label,
  helper,
  ...props
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  helper?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...props}
        id={id}
        type="file"
        aria-describedby={helper ? `${id}-hint` : undefined}
        className="border-dashed py-3"
      />
      {helper && (
        <p id={`${id}-hint`} className="text-small text-muted-foreground">
          {helper}
        </p>
      )}
    </div>
  );
}

export function DateTimeField({
  id,
  label,
  type,
  helper,
  ...props
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  type: "date" | "time" | "datetime-local";
  helper?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...props}
        id={id}
        type={type}
        aria-describedby={helper ? `${id}-hint` : undefined}
      />
      {helper && (
        <p id={`${id}-hint`} className="text-small text-muted-foreground">
          {helper}
        </p>
      )}
    </div>
  );
}

export function SearchBar({
  id,
  label,
  ...props
}: ComponentProps<typeof Input> & { id: string; label: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input {...props} id={id} type="search" autoComplete="off" />
    </div>
  );
}

export function FormHint({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <Text
      slot="description"
      id={id}
      className="text-small text-muted-foreground"
    >
      {children}
    </Text>
  );
}
