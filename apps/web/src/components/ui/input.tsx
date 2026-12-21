"use client";

import * as React from "react";
import {
  composeRenderProps,
  Input as InputPrimitive,
} from "react-aria-components";

import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  ...props
}: React.ComponentProps<typeof InputPrimitive>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={composeRenderProps(className, (className) =>
        cn(
          "input-focus min-h-12 w-full min-w-0 rounded-md border border-input-border bg-surface px-3.5 py-2 text-body text-foreground transition-[border-color,box-shadow] duration-150 ease-standard file:me-3 file:min-h-8 file:cursor-pointer file:rounded-sm file:border-0 file:bg-muted file:px-3 file:text-small file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-danger",
          className,
        ),
      )}
      {...props}
    />
  );
}

export { Input };