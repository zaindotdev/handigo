"use client";

import * as React from "react";
import {
  composeRenderProps,
  TextArea as TextareaPrimitive,
} from "react-aria-components";

import { cn } from "@/lib/utils";

function Textarea({
  className,
  ...props
}: React.ComponentProps<typeof TextareaPrimitive>) {
  return (
    <TextareaPrimitive
      data-slot="textarea"
      className={composeRenderProps(className, (className) =>
        cn(
          "input-focus flex field-sizing-content min-h-28 w-full resize-y rounded-md border border-input-border bg-surface px-3.5 py-3 text-body text-foreground transition-[border-color,box-shadow] duration-150 ease-standard placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-danger",
          className,
        ),
      )}
      {...props}
    />
  );
}

export { Textarea };