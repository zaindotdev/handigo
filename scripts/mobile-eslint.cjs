// Expo's ESLint parser needs the TypeScript 6 API when the root compiler is 7.
const { createRequire } = require("node:module");
const path = require("node:path");
const workspaceRequire = createRequire(path.resolve(__dirname, "../apps/mobile/package.json"));
const supportedTypescript = workspaceRequire("@typescript/old");
for (const entry of new Set([
  workspaceRequire.resolve("typescript"),
  require.resolve("typescript"),
])) {
  require.cache[entry] = {
    id: entry,
    filename: entry,
    loaded: true,
    exports: supportedTypescript,
  };
}
process.chdir(path.resolve(__dirname, "../apps/mobile"));
require(path.join(path.dirname(workspaceRequire.resolve("eslint/package.json")), "bin/eslint.js"));
