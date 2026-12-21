"use client";

import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Disclosure,
  DisclosurePanel,
  Heading,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tooltip,
  TooltipTrigger,
} from "react-aria-components";
import { ChevronDown } from "lucide-react";

export function Accordion({
  title,
  children,
  defaultExpanded = false,
}: {
  title: string;
  children: ReactNode;
  defaultExpanded?: boolean;
}) {
  return (
    <Disclosure
      defaultExpanded={defaultExpanded}
      className="group rounded-lg border border-border bg-surface"
    >
      <Heading>
        <AriaButton
          slot="trigger"
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-5 py-3 text-start text-body font-semibold text-foreground transition-colors duration-150 hover:bg-muted"
        >
          <span>{title}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-primary transition-transform duration-220 group-data-expanded:rotate-180"
          />
        </AriaButton>
      </Heading>
      <DisclosurePanel className="px-5 pb-5 text-body text-muted-foreground">
        {children}
      </DisclosurePanel>
    </Disclosure>
  );
}

export function ViewTabs({
  label,
  items,
  selectedKey,
  onSelectionChange,
}: {
  label: string;
  items: Array<{ id: string; label: string; content: ReactNode }>;
  selectedKey?: string;
  onSelectionChange?: (id: string) => void;
}) {
  return (
    <Tabs
      selectedKey={selectedKey}
      onSelectionChange={(key) => onSelectionChange?.(String(key))}
      className="min-w-0"
    >
      <TabList
        aria-label={label}
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {items.map((item) => (
          <Tab
            id={item.id}
            key={item.id}
            className="min-h-11 cursor-pointer rounded-md border border-transparent px-4 py-3 text-small font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted data-selected:border-primary data-selected:bg-primary-soft data-selected:text-primary data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring"
          >
            {item.label}
          </Tab>
        ))}
      </TabList>
      {items.map((item) => (
        <TabPanel id={item.id} key={item.id} className="pt-5 outline-offset-4">
          {item.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}

export function HelpTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <TooltipTrigger delay={300}>
      {children}
      <Tooltip className="z-50 max-w-xs rounded-md border border-border bg-surface px-3 py-2 text-small text-foreground shadow-md duration-150 data-entering:animate-in data-entering:fade-in-0 data-exiting:animate-out data-exiting:fade-out-0">
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
}
