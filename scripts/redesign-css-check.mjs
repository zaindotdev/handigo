import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { transform } from "lightningcss";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = resolve("apps/web/src/app/globals.css");
const result = await postcss([tailwind({ base: resolve("apps/web"), optimize: false })]).process(
  readFileSync(file, "utf8"),
  { from: file },
);
try {
  transform({ filename: file, code: Buffer.from(result.css), minify: false });
  console.log("Tailwind output parses successfully.");
} catch (error) {
  const lines = result.css.split("\n");
  console.error(error.message, error.loc);
  console.error(lines.slice(Math.max(0, error.loc.line - 3), error.loc.line + 3).join("\n"));
  writeFileSync(resolve("docs/redesign/generated-css-debug.txt"), result.css);
  process.exitCode = 1;
}
