"use client";

import {
  composeRenderProps,
  Switch as SwitchPrimitive,
  type SwitchProps as SwitchPrimitiveProps,
} from "react-aria-components";

import { cn } from "@/lib/utils";

function Switch({
  className,
  size = "default",
  children,
  ...props
}: SwitchPrimitiveProps & {
  size?: "sm" | "default";
}) {
  return (
    <SwitchPrimitive
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center gap-3 rounded-full outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {composeRenderProps(children, (children, { isSelected }) => (
        <>
          <span
            data-slot="switch-track"
            data-selected={isSelected || undefined}
            className="pointer-events-none relative block h-6 w-11 shrink-0 rounded-full bg-foreground/15 transition-colors duration-200 ease-out group-hover/switch:bg-foreground/25 data-selected:bg-primary group-hover/switch:data-selected:bg-primary group-data-[size=sm]/switch:h-5 group-data-[size=sm]/switch:w-9"
          >
            <span
              data-slot="switch-thumb"
              data-selected={isSelected || undefined}
              className="absolute start-1 top-1 size-4 rounded-full bg-white shadow-sm transition-[translate] duration-200 ease-[cubic-bezier(.22,1,.36,1)] data-selected:translate-x-5 rtl:data-selected:-translate-x-5 group-data-[size=sm]/switch:start-[3px] group-data-[size=sm]/switch:top-[3px] group-data-[size=sm]/switch:size-3.5 group-data-[size=sm]/switch:data-selected:translate-x-4 rtl:group-data-[size=sm]/switch:data-selected:-translate-x-4 motion-reduce:transition-none"
            />
          </span>
          {children}
        </>
      ))}
    </SwitchPrimitive>
  );
}

export { Switch };
