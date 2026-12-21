"use client";

import { Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { ChevronDown } from "lucide-react";
import { Button } from "./button";

export function DropdownMenu({
  label,
  items,
  onAction,
}: {
  label: string;
  items: Array<{
    id: string;
    label: string;
    destructive?: boolean;
    disabled?: boolean;
  }>;
  onAction: (id: string) => void;
}) {
  return (
    <MenuTrigger>
      <Button variant="secondary">
        {label}
        <ChevronDown aria-hidden="true" />
      </Button>
      <Popover className="z-50 min-w-48 max-w-[calc(100vw-32px)] rounded-md border border-border bg-surface p-1 shadow-md duration-220 data-entering:animate-in data-entering:fade-in-0">
        <Menu
          aria-label={label}
          onAction={(key) => onAction(String(key))}
          disabledKeys={items
            .filter((item) => item.disabled)
            .map((item) => item.id)}
          className="outline-none"
        >
          {items.map((item) => (
            <MenuItem
              key={item.id}
              id={item.id}
              textValue={item.label}
              className={`flex min-h-11 cursor-pointer items-center rounded-sm px-3 py-3 text-small outline-none transition-colors duration-150 data-focused:bg-muted data-disabled:cursor-not-allowed data-disabled:opacity-50 ${item.destructive ? "text-danger-strong" : "text-foreground"}`}
            >
              {item.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
