"use client";

import {
  Button,
  ComboBox,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
} from "react-aria-components";
import { Check, ChevronDown } from "lucide-react";

export function ComboBoxField({
  label,
  options,
  selectedKey,
  onSelectionChange,
  isDisabled,
}: {
  label: string;
  options: Array<{ id: string; label: string }>;
  selectedKey?: string | null;
  onSelectionChange?: (key: string | null) => void;
  isDisabled?: boolean;
}) {
  return (
    <ComboBox
      defaultItems={options}
      selectedKey={selectedKey}
      onSelectionChange={(key) =>
        onSelectionChange?.(key == null ? null : String(key))
      }
      isDisabled={isDisabled}
      className="space-y-2"
    >
      <Label className="text-small font-semibold">{label}</Label>
      <div className="flex min-h-12 items-center rounded-md border border-input-border bg-surface focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/25">
        <Input className="min-h-12 min-w-0 flex-1 rounded-md bg-transparent px-3.5 text-body outline-none disabled:opacity-50" />
        <Button
          aria-label={`Show ${label.toLowerCase()} options`}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-primary transition-colors duration-150 hover:bg-primary-soft"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <Popover className="z-50 w-[min(320px,calc(100vw-32px))] overflow-hidden rounded-md border border-border bg-surface shadow-md duration-220 data-entering:animate-in data-entering:fade-in-0">
        <ListBox<{ id: string; label: string }>
          className="max-h-72 overflow-y-auto p-1 outline-none"
          renderEmptyState={() => (
            <p className="px-3 py-4 text-small text-muted-foreground">
              No matching options. Try another search.
            </p>
          )}
        >
          {(option) => (
            <ListBoxItem
              id={option.id}
              textValue={option.label}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-sm px-3 py-3 text-small outline-none data-focused:bg-primary-soft data-focused:text-primary data-selected:bg-primary-soft"
            >
              {({ isSelected }) => (
                <>
                  <span>{option.label}</span>
                  {isSelected && (
                    <Check aria-hidden="true" className="size-4" />
                  )}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
