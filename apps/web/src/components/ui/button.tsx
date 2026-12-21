"use client";

import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import {
  Button as ButtonPrimitive,
  Link as LinkPrimitive,
  composeRenderProps,
  type ButtonProps as ButtonPrimitiveProps,
  type LinkProps as LinkPrimitiveProps,
} from "react-aria-components";
import { Loader2 } from "lucide-react";

const buttonVariants = cva(
  "group/button relative inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-transparent bg-clip-padding font-sans text-base font-semibold leading-none whitespace-nowrap transition-colors duration-150 ease-standard select-none active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-danger [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Footer button style: ink, white text, pill
        default:
          "bg-brand-ink text-white hover:bg-brand-ink-soft data-pressed:bg-brand-ink-soft",
        // Same shape and size, flipped for ink or image surfaces
        "on-dark":
          "bg-brand-lime text-brand-ink hover:bg-brand-lime/90 data-pressed:bg-brand-lime/90",
        outline:
          "border-input-border bg-surface text-foreground hover:bg-muted data-pressed:bg-muted aria-expanded:bg-muted",
        secondary:
          "border-input-border bg-surface text-foreground hover:bg-muted data-pressed:bg-muted aria-expanded:bg-muted",
        ghost:
          "bg-transparent text-primary hover:bg-primary-soft data-pressed:bg-primary-soft aria-expanded:bg-primary-soft",
        destructive:
          "bg-danger text-on-status hover:bg-danger/90 data-pressed:bg-danger/90",
        link: "text-primary underline underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5",
        xs: "h-11 px-3 text-small",
        sm: "h-11 px-4 text-small",
        lg: "h-12 px-6",
        icon: "size-11 p-0",
        "icon-xs": "size-11 p-0",
        "icon-sm": "size-11 p-0",
        "icon-lg": "size-12 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: Omit<ButtonPrimitiveProps, "className"> &
  React.RefAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    className?: string;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {composeRenderProps(children, (content, { isPending }) => (
        <>
          <span
            className={cn(
              "inline-flex items-center justify-center [flex-direction:inherit] [gap:inherit]",
              isPending && "opacity-0",
            )}
          >
            {content}
          </span>
          {isPending && (
            <Loader2
              aria-hidden="true"
              className="absolute size-4 animate-spin motion-reduce:animate-none"
            />
          )}
        </>
      ))}
    </ButtonPrimitive>
  );
}

function LinkButton({
  className,
  variant = "default",
  size = "default",
  ...props
}: Omit<LinkPrimitiveProps, "className"> &
  VariantProps<typeof buttonVariants> & {
    className?: string;
  }) {
  return (
    <LinkPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, LinkButton, buttonVariants };