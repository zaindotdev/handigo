import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
for (const name of [
  "HARDENING_TEST_DATABASE_URL",
  "HARDENING_TEST_REDIS_URL",
]) {
  const value = process.env[name];
  if (!value)
    throw new Error(
      name + " is required; integration tests must not silently skip",
    );
  const url = new URL(value);
  if (!["127.0.0.1", "localhost"].includes(url.hostname))
    throw new Error("Tests require local services");
  if (name.includes("DATABASE") && !/test|hardening/.test(url.pathname))
    throw new Error("Tests require a dedicated database");
}
process.env.AUTH_RATE_TEST_REDIS_URL = process.env.HARDENING_TEST_REDIS_URL;
// Separate processes isolate module mocks, singleton shutdown and HTTP quotas.
const suites = [
  [
    "apps/http/src",
    "apps/web/src/lib",
  ],
  ["apps/tests/http"],
  ["apps/ws/src/socket/index.test.ts"],
];
for (const paths of suites) {
  const child = Bun.spawn(
    [process.execPath, "test", "--timeout", "30000", ...paths],
    {
      cwd: root,
      env: process.env,
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  const result = await child.exited;
  if (result !== 0) process.exit(result);
}
