"use client";

import {
  Checkbox as CheckboxPrimitive,
  composeRenderProps,
  type CheckboxProps,
} from "react-aria-components";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, MinusIcon } from "lucide-react";

import { cn } from "@/lib/utils";

function Checkbox({ className, children, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive
      data-slot="checkbox"
      className={cn(
        "peer group/checkbox relative inline-flex shrink-0 cursor-pointer items-center gap-3 rounded-md outline-none",
        // Keeps a 44px touch target without adding visual spacing
        "before:absolute before:-inset-2.5 before:content-['']",
        "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {composeRenderProps(
        children,
        (children, { isSelected, isIndeterminate }) => {
          const active = isSelected || isIndeterminate;

          return (
            <>
              <span
                data-slot="checkbox-indicator"
                data-selected={active || undefined}
                className="relative grid size-6 shrink-0 place-content-center overflow-hidden rounded-md border border-foreground/25 bg-background text-white transition-[background-color,border-color,box-shadow] duration-200 ease-out group-hover/checkbox:border-foreground/50 data-selected:border-primary data-selected:bg-primary group-hover/checkbox:data-selected:border-primary group-data-[pressed]/checkbox:scale-95 motion-reduce:transition-none"
              >
                <AnimatePresence initial={false}>
                  {active && (
                    <motion.span
                      key={isIndeterminate ? "minus" : "check"}
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 28,
                      }}
                      className="flex"
                    >
                      {isIndeterminate ? (
                        <MinusIcon
                          className="size-4"
                          strokeWidth={3}
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckIcon
                          className="size-4"
                          strokeWidth={3}
                          aria-hidden="true"
                        />
                      )}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              {children}
            </>
          );
        },
      )}
    </CheckboxPrimitive>
  );
}

export { Checkbox };