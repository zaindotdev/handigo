# Handigo

Handigo is a service marketplace for connecting customers with technicians. Customers can publish location-aware service requests, receive bids, select a technician, and manage the resulting contract. Technicians can maintain a service profile, discover nearby work, submit bids, and complete jobs. The platform also provides authenticated messaging, notifications, verification workflows, disputes, ratings, and administrative tooling.

The repository is a Bun/Turborepo monorepo containing the web application, Expo mobile application, HTTP API, realtime WebSocket service, background worker, and shared Prisma database package.

## Features

- Email/password authentication plus Google, Facebook, and Apple OAuth flows.
- Email verification, password reset, refresh-token sessions, account updates, and scheduled account deletion.
- Separate customer, technician, and administrator roles with role-specific web and mobile routes.
- Customer profiles, technician profiles, saved addresses, service categories, and geocoded locations.
- Service requests with budgets, urgency, bid deadlines, images, and nearby-technician discovery.
- Technician bids with acceptance/rejection and expiry handling.
- Contract lifecycle with completion requests, confirmation, rejection, disputes, and ratings.
- Direct and service-request conversations with read state, pinning, unread counts, and attachments.
- In-app notifications, notification preferences, push-token registration, and Expo push delivery.
- Technician document verification and administrator review.
- User/message/profile/service-request/rating reporting and administrator resolution workflows.
- Swagger UI and generated OpenAPI JSON for the HTTP API.
- Redis-backed domain events and BullMQ queues for email, notifications, file uploads, and maintenance jobs.
- Cloudinary uploads, Resend email delivery, Sentry instrumentation, Helmet, CORS, and structured logging.

## Technology stack

| Area                           | Technologies                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| Runtime and package management | Bun 1.3.14 in the root manifest; Node.js 22.23.1 or newer is declared as the engine        |
| Monorepo                       | Turborepo 2.10.x, Bun workspaces, TypeScript                                               |
| Web                            | Next.js 16.3.3, React 19, Tailwind CSS 4, TanStack Query, React Aria, Socket.IO client     |
| Mobile                         | Expo SDK 57, Expo Router, React Native 0.86, React Native Web                              |
| HTTP API                       | Express 5, Passport, JWT (`jose`/`jsonwebtoken`), Zod-based shared validations, Swagger UI |
| Realtime                       | Socket.IO 4.8 over a Bun/Express server                                                    |
| Database                       | PostgreSQL with PostGIS, Prisma 7, `@prisma/adapter-pg`, `pg`                              |
| Queues and events              | Redis, ioredis, BullMQ, shared `@handigo/events` and `@handigo/jobs` packages              |
| External services              | Cloudinary, Resend, Expo push notifications, Google geocoding, optional Sentry             |

## Architecture

```text
Web (Next.js) ───────┐
                     ├── REST/JSON ── HTTP API ── Prisma ── PostgreSQL/PostGIS
Mobile (Expo) ───────┘                    │
                                         ├── Redis ── BullMQ ── Worker
                                         ├── Redis ── domain events ── WebSocket service ── Socket.IO clients
                                         └── Cloudinary / Resend / OAuth / geocoding / Sentry
```

- `apps/web` is the browser client and uses the API through `NEXT_PUBLIC_API_URL` (or the compatibility alias `NEXT_PUBLIC_BASE_URL`).
- `apps/mobile` is the Expo client. Its `BASE_URL`, `SOCKET_URL`, and `WEB_URL` point to deployed or local services.
- `apps/http` owns the REST API, authentication, validation, controllers, Swagger specification, and API-side job publishing.
- `apps/ws` authenticates Socket.IO connections with the same access-token secret as the API and broadcasts domain, conversation, job, and notification events.
- `apps/worker` consumes Redis queues for durable domain processing, email, notifications, Cloudinary uploads, and scheduled maintenance.
- `packages/db` owns the Prisma schema, generated client, migrations, and database connection.
- `packages/events`, `packages/jobs`, `packages/logger`, and `packages/validations` provide shared contracts and infrastructure used by the applications.

## Prerequisites

- [Bun](https://bun.sh/) 1.3.14 for the repository lockfile and scripts.
- Node.js 22.23.1 or newer if using tooling that relies on the declared engine.
- PostgreSQL with the PostGIS extension enabled.
- Redis 7 or a compatible Redis service.
- Provider credentials for the integrations you intend to exercise: Cloudinary is required by the API/worker startup checks; OAuth, Resend, geocoding, and Expo credentials are required for their respective features.

## Getting started

### 1. Install dependencies

```bash
git clone <repository-url>
cd handigo
bun install
```

### 2. Configure environment files

Copy the example files and fill in real values. The examples are scoped to the application that reads them:

```bash
cp apps/http/.env.example apps/http/.env
cp apps/ws/.env.example apps/ws/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
cp apps/worker/.env.example apps/worker/.env
cp packages/db/.env.example packages/db/.env
```

The API and WebSocket service require `DATABASE_URL`, `REDIS_URL`, `NODE_ENV`, Cloudinary credentials, and the relevant token secrets at startup. The API also requires `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY`, `SESSION_SECRET`, and `FRONTEND_URL`; see [Environment variables](#environment-variables).

### 3. Generate the Prisma client and apply migrations

`DATABASE_URL` is used for application queries. `DIRECT_URL` is used by Prisma migrations when the database uses a pooler:

```bash
bun run --filter=@handigo/db generate
bun run --filter=@handigo/db migrate
```

`migrate` runs `prisma migrate dev` and is intended for local development. For an existing deployment, apply committed migrations with:

```bash
bunx prisma migrate deploy --schema packages/db/prisma/schema.prisma
```

The database schema requires PostgreSQL's PostGIS extension. The repository includes seed and admin-creation scripts, but their data and operational policy are project-specific:

```bash
bun run --filter=@handigo/db seed
bun run --filter=@handigo/db create-admin
```

### 4. Start dependencies and applications

Start Redis using your local Redis service and configure `REDIS_URL` for the applications.

Then run all development tasks from the repository root:

```bash
bun run dev
```

Or run a single workspace:

```bash
bun run --filter=http dev
bun run --filter=@handigo/ws dev
bun run --filter=worker dev
bun run --filter=web dev
bun run --filter=mobile start
```

The default development ports are:

| Service           | Address                  |
| ----------------- | ------------------------ |
| Next.js web       | `http://localhost:3000`  |
| HTTP API          | `http://localhost:8000`  |
| Socket.IO service | `http://localhost:8001`  |
| Redis             | `redis://localhost:6379` |

## Environment variables

Values below are taken from the checked-in `.env.example` files and startup validation. Do not commit populated environment files, private OAuth keys, or Cloudinary/API secrets.

### Database (`packages/db/.env`)

| Variable       | Description                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | PostgreSQL connection used by the application; the example is a transaction-mode pooler URL |
| `DIRECT_URL`   | Session-mode PostgreSQL connection used by Prisma migrations                                |

### HTTP API (`apps/http/.env`)

| Variable                                                                                                  | Description                                                           |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `PORT`                                                                                                    | API port; defaults to `8000`                                          |
| `NODE_ENV`                                                                                                | Must be `development`, `test`, or `production`                        |
| `CORS_ORIGIN`                                                                                             | Comma-separated browser origins allowed for credentialed requests     |
| `ACCESS_TOKEN_SECRET` / `REFRESH_TOKEN_SECRET`                                                            | JWT signing secrets                                                   |
| `ACCESS_TOKEN_EXPIRY` / `REFRESH_TOKEN_EXPIRY`                                                            | Token lifetimes, for example `15m` and `7d`                           |
| `SESSION_SECRET`                                                                                          | Session/OAuth secret                                                  |
| `APP_URL` / `FRONTEND_URL`                                                                                | API and browser application URLs                                      |
| `MOBILE_APP_SCHEME`                                                                                       | Deep-link scheme, default example `handigo`                           |
| `REDIS_URL`                                                                                               | Redis connection used for events and jobs                             |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`                                  | Image, document, and attachment storage                               |
| `GOOGLE_GEOCODING_API_KEY`                                                                                | Google reverse-geocoding integration                                  |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                                                               | Google OAuth                                                          |
| `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` / `FACEBOOK_GRAPH_API_VERSION`                                  | Facebook OAuth                                                        |
| `APPLE_CLIENT_ID` / `APPLE_IOS_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY_BASE64` | Apple OAuth and native sign-in; the private key is supplied as base64 |
| `SENTRY_DSN` / `SENTRY_TRACES_SAMPLE_RATE`                                                                | Optional production error and trace monitoring                        |

### Web (`apps/web/.env.local`)

| Variable                                                                                                                   | Description                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                                                                                                      | Browser-visible API base URL, normally ending in `/api/v1`                |
| `NEXT_PUBLIC_BASE_URL`                                                                                                     | Backward-compatible API URL alias; `NEXT_PUBLIC_API_URL` takes precedence |
| `NEXT_PUBLIC_WS_URL`                                                                                                       | Browser-visible Socket.IO origin                                          |
| `NEXT_PUBLIC_BUSINESS_LEGAL_NAME` / `NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER` / `NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS` | Business details displayed by the site                                    |
| `SENTRY_DSN` / `SENTRY_TRACES_SAMPLE_RATE` / `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`            | Optional Sentry configuration                                             |

Next.js public variables are embedded at build time. Changing them requires rebuilding the web image.

### Mobile (`apps/mobile/.env`)

`HANDIGO_*` values configure the Expo app identity and native bundle identifiers. `GOOGLE_SERVICES_FILE` points to the native Google services file. `BASE_URL`, `SOCKET_URL`, and `WEB_URL` configure the API, realtime service, and web deep-link destinations.

### WebSocket service (`apps/ws/.env`)

`REDIS_URL`, `ACCESS_TOKEN_SECRET`, `PORT` (default `8001`), `CORS_ORIGIN`, `NODE_ENV`, `DATABASE_URL`, and the Cloudinary credentials are required by the service's environment validation. `ACCESS_TOKEN_SECRET` must match the HTTP API.

### Worker (`apps/worker/.env`)

`DATABASE_URL`, `REDIS_URL`, `RESEND_API_KEY`, `FROM_EMAIL`, the three Cloudinary variables, `UPLOAD_TMP_DIR`, and `EXPO_ACCESS_TOKEN` configure the worker.

## Usage

After the API is running, open the web client at `http://localhost:3000`. The web app exposes public marketing, policy, help, and blog pages, plus authenticated customer, technician, and admin areas. The mobile app uses Expo Router and provides separate authenticated customer and technician flows.

For realtime development, clients connect to Socket.IO with an access token in the handshake auth:

```ts
import { io } from "socket.io-client";

const socket = io("http://localhost:8001", {
  auth: { token: accessToken },
  transports: ["websocket"],
});
```

The server places authenticated clients in `user:<userId>` and role-specific rooms (`customer:<userId>`, `technician:<userId>`, or `admin:<userId>`). Event handlers in `apps/ws/src/events` publish service-request, bid, job, conversation, and notification updates.

## API

The API prefix defaults to `/api/v1` and can be changed with `API_PREFIX`. Interactive documentation is served by the running API:

- Swagger UI: `http://localhost:8000/api/v1/docs`
- OpenAPI JSON: `http://localhost:8000/api/v1/docs/openapi.json`
- Health: `GET /api/v1/healthcheck`

The health controller also contains a readiness check implementation, but the current router mounts only `/healthcheck`; `/health/ready` is not currently an exposed route.

Most endpoints require the authenticated user session or bearer access token. The API uses credentialed CORS and cookies for refresh/session flows; use the API's actual response schemas in the OpenAPI document rather than assuming a generic response shape.

### Endpoint groups

| Group                 | Implemented routes                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auth                  | Register/login, OAuth callbacks and exchange, Apple native nonce/sign-in, refresh/logout, current user, email verification, password reset, account update/avatar/password, and account deletion |
| Profiles              | Customer and technician profile CRUD, technician search, verification submission/review, and address CRUD                                                                                        |
| Marketplace           | Service-category CRUD; service-request listing, creation, update, deletion, detail, and nearby search; bid listing/detail/update/delete, accept, and reject                                      |
| Work lifecycle        | Contract lookup and completion request/confirmation/rejection; ratings for completed service requests                                                                                            |
| Messaging             | Conversation creation/list/detail/deletion, message listing/creation/detail, attachments, read/unread state, pinning, and unread count                                                           |
| Safety and moderation | Customer disputes and cancellation; admin dashboards, user status, verification review, dispute review/resolution, and report review                                                             |
| Notifications         | Listing, test notification, unread/app badge counts, read/read-all, preferences, push-token registration/removal, and deletion                                                                   |
| Utilities             | Reverse geocoding and health checking                                                                                                                                                            |

The authoritative endpoint list and request/response definitions are [`apps/http/src/libs/swagger-output.json`](./apps/http/src/libs/swagger-output.json).

## Database

The Prisma schema is [`packages/db/prisma/schema.prisma`](./packages/db/prisma/schema.prisma). It uses PostgreSQL and PostGIS geography columns for customer, technician, and service-request locations.

### Core models and relationships

- `User` is the root identity and role record. It has optional `CustomerProfile` and `TechnicianProfile` records and owns addresses, sessions, social accounts, notifications, push tokens, conversations, reports, disputes, and deletion requests.
- `CustomerProfile` creates `ServiceRequest` and `Rating` relationships.
- `TechnicianProfile` belongs to many `ServiceCategory` records, receives `Bid` and `Rating` records, owns a `Verification`, and may be assigned to `ServiceRequest` records.
- `ServiceRequest` belongs to a customer and category, may be assigned to a technician, and has bids, one contract, one dispute, one conversation, and one rating.
- `Bid` belongs to a service request and technician; an accepted bid can produce a `Contract`.
- `Contract` tracks agreed terms/amount and completion state for one service request.
- `Conversation`, `ConversationParticipant`, `Message`, and `MessageAttachment` implement direct and job-related messaging.
- `Notification`, `PushToken`, and `NotificationPreference` implement in-app and push notification state.
- `Dispute` and `Report` support customer safety and administrator moderation workflows.
- `Verification`, `AccountDeletionRequest`, `RefreshToken`, `VerificationToken`, `OutboxEvent`, `AccountErasureTask`, and `ErasureAudit` support identity, compliance, and durable background processing.

The schema defines enums for roles, service/bid/contract/dispute/report status, authentication providers, verification, deletion, and urgency. Migrations are stored under [`packages/db/prisma/migrations`](./packages/db/prisma/migrations).

## Project structure

```text
apps/
  http/       Express REST API and OpenAPI generation
  web/        Next.js browser application
  mobile/     Expo/React Native application
  ws/         Socket.IO realtime service
  worker/     BullMQ consumers and scheduled maintenance
  tests/      API/integration test workspace
packages/
  db/         Prisma schema, migrations, generated client, seed/admin scripts
  events/     Redis event bus contracts
  jobs/       Queue names and job payloads
  logger/     Shared logging package
  validations/Shared request validation schemas
scripts/      Repository audits and lint helpers
turbo.json    Turborepo task graph and caching configuration
bun.lock      Bun lockfile
```

## Development commands

```bash
bun run dev           # all persistent development tasks
bun run build         # build all workspaces through Turborepo
bun run lint          # lint workspaces
bun run check-types   # TypeScript checks through Turborepo
bun run format        # format TypeScript/TSX/Markdown
bun run audit:links   # validate web links
bun run audit:contrast # validate color contrast
```

The worker also exposes `bun run --filter=worker test` for its Bun tests. The API workspace can regenerate its OpenAPI document with:

```bash
bun run --filter=http generate-docs
```

## Deployment

Deployment configuration and automation are intentionally not included. Set up deployment infrastructure separately for the hosting provider you choose.

## Documentation and source of truth

The root README is intentionally focused on the current monorepo. More detailed operational notes are available in:

- [`apps/http/src/libs/swagger-output.json`](./apps/http/src/libs/swagger-output.json) for API schemas.
- [`packages/db/prisma/schema.prisma`](./packages/db/prisma/schema.prisma) for the database contract.
- Each workspace's `package.json` for its exact scripts and dependencies.
