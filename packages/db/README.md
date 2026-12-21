# db

To install dependencies:

```bash
bun install
```

To run:

```bash
bun run src/index.ts
```

This project was created using `bun init` in bun v1.3.14. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.

# Create an administrator

From `packages/db`, run:

```sh
bun run create-admin
```

Or from the repository root:

```sh
bun run --cwd packages/db create-admin
```

The interactive command asks for first name, last name, email, password, and
password confirmation. Password input is hidden. Use at least 8 characters and
at most 72 UTF-8 bytes to remain compatible with the API's bcrypt authentication.

It uses the package's configured `DATABASE_URL` and creates an active `ADMIN`
with `emailVerified: true` and `hadOnboarded: true`. Existing accounts are never
overwritten or promoted. Press Ctrl+C to cancel before creation. No verification
email is sent, and no password or hash is printed.
