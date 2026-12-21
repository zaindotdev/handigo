import { cn } from "../apps/web/src/lib/utils";

for (const size of ["display", "h1", "h2", "h3", "body", "small", "caption"]) {
  const merged = cn("text-base text-on-primary", `text-${size}`);
  if (
    !merged.includes("text-on-primary") ||
    !merged.includes(`text-${size}`) ||
    merged.includes("text-base")
  ) {
    throw new Error(
      `Custom type token removed a semantic color or retained a conflicting size: ${merged}`,
    );
  }
}
console.log("All custom typography tokens preserve semantic colors and replace previous sizes.");
