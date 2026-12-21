import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const css = readFileSync(new URL("../apps/web/src/app/globals.css", import.meta.url), "utf8");
const tokens = (block) =>
  Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*(#[\da-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
const light = tokens(css.split("@theme static {")[1].split("}\n")[0]);
const dark = { ...light, ...tokens(css.split('[data-theme="dark"] {')[1].split("}\n")[0]) };
const luminance = (hex) => {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((value) => parseInt(value, 16) / 255);
  const linear = rgb.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
};
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
const pairs = [];
for (const background of ["background", "surface", "muted"]) {
  for (const foreground of ["foreground", "muted-foreground", "primary"])
    pairs.push([foreground, background, 4.5]);
  if (background !== "muted") pairs.push(["input-border", background, 3]);
  pairs.push(["ring", background, 3]);
}
pairs.push(
  ["on-primary", "primary", 4.5],
  ["on-primary", "primary-hover", 4.5],
  ["primary", "primary-soft", 4.5],
  ["on-highlight", "highlight", 4.5],
);
for (const status of ["success", "warning", "danger", "info"]) {
  pairs.push(["on-status", status, 4.5], [status + "-strong", status + "-soft", 4.5]);
  for (const background of ["background", "surface", "muted"]) {
    pairs.push([status + "-strong", background, 4.5], [status, background, 3]);
  }
}
const rows = [];
let failures = 0;
for (const [name, theme] of Object.entries({ light, dark })) {
  for (const [foreground, background, threshold] of pairs) {
    if (!theme[foreground] || !theme[background])
      throw new Error(`Missing pair ${foreground}/${background}`);
    const ratio = contrast(theme[foreground], theme[background]);
    const passed = ratio >= threshold;
    if (!passed) failures++;
    rows.push(
      `| ${name} | ${foreground} | ${background} | ${ratio.toFixed(2)}:1 | ${threshold}:1 | ${passed ? "Pass" : "FAIL"} |`,
    );
  }
}
const report =
  "# Theme contrast audit\n\nComputed from apps/web/src/app/globals.css using WCAG relative luminance. Decorative borders intentionally have no 3:1 requirement; interactive boundaries use input-border. Disabled controls are exempt from contrast requirements. Opacity overlays and rendered page combinations require a separate browser audit.\n\n| Theme | Foreground or boundary | Background | Ratio | Required | Result |\n|---|---|---|---|---|---|\n" +
  rows.join("\n") +
  "\n";
writeFileSync(fileURLToPath(new URL("../docs/redesign/CONTRAST.md", import.meta.url)), report);
console.log(`${pairs.length * 2} token pairs checked; ${failures} failures.`);
if (failures) process.exitCode = 1;
