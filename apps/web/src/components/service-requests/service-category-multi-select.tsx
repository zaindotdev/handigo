"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Dialog } from "react-aria-components";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverTrigger } from "@/components/ui/popover";

export function ServiceCategoryMultiSelect({
  categories,
  loading,
  selectedIds,
  onToggle,
}: {
  categories: Array<{ id: string; name: string }>;
  loading: boolean;
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const names = categories
    .filter((category) => selectedIds.includes(category.id))
    .map((category) => category.name);
  return (
    <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        isDisabled={loading}
        aria-label="Service categories"
        className="h-auto min-h-12 w-full justify-between whitespace-normal text-start font-normal [&>span]:w-full [&>span]:justify-between"
      >
        <span className="min-w-0 flex-1 truncate text-start">
          {loading
            ? "Loading categories…"
            : names.length
              ? names.join(", ")
              : "Select service categories"}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
      </Button>
      <Popover
        placement="bottom start"
        className="w-(--trigger-width) max-w-[calc(100vw-2rem)] overflow-y-auto p-2"
      >
        <Dialog aria-label="Service categories" className="min-w-0 outline-none">
          {categories.length === 0 && !loading && (
            <p className="p-3 text-small text-muted-foreground">No service categories available.</p>
          )}
          <div className="space-y-1">
            {categories.map((category) => (
              <Checkbox
                key={category.id}
                isSelected={selectedIds.includes(category.id)}
                onChange={() => onToggle(category.id)}
                className="h-auto min-h-11 w-full justify-start gap-3 rounded-md px-3 py-2 text-small hover:bg-muted"
              >
                {category.name}
              </Checkbox>
            ))}
          </div>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  );
}
