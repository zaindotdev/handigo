"use client";

import { FileText, ExternalLink } from "lucide-react";
import { Button } from "./button";
import { Dialog, DialogTitle, DialogTrigger } from "./dialog";

export function DocumentViewer({ url, label }: { url: string; label: string }) {
  return (
    <DialogTrigger>
      <Button variant="secondary">
        <FileText aria-hidden="true" />
        {label}
      </Button>
      <Dialog className="sm:max-w-4xl">
        <DialogTitle>{label}</DialogTitle>
        <iframe
          src={url}
          title={label}
          sandbox=""
          className="h-[60dvh] w-full rounded-md border border-border bg-background"
        />
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 text-primary underline underline-offset-4 transition-colors duration-150 hover:text-primary-hover"
        >
          Open original document
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
        <p className="text-small text-muted-foreground">
          If the preview is unavailable, open the original document to review it.
        </p>
      </Dialog>
    </DialogTrigger>
  );
}
