// Use the installed TypeScript 6 API for ESLint while tsc uses TypeScript 7.
// TypeScript 7's version-only compatibility module cannot serve the parser.
const { createRequire } = require("node:module");
const path = require("node:path");
const workspaceRequire = createRequire(path.resolve(__dirname, "../apps/web/package.json"));
const typescriptEntry = workspaceRequire.resolve("typescript");
const supportedTypescript = workspaceRequire("@typescript/old");
for (const entry of new Set([typescriptEntry, require.resolve("typescript")])) {
  require.cache[entry] = {
    id: entry,
    filename: entry,
    loaded: true,
    exports: supportedTypescript,
  };
}
process.chdir(path.resolve(__dirname, "../apps/web"));
require(path.join(path.dirname(workspaceRequire.resolve("eslint/package.json")), "bin/eslint.js"));
