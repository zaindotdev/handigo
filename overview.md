# Handigo project overview

Working-tree snapshot: 6 October 2026. Deployment configuration described in this historical snapshot has since been removed; no deployment manifests or automation are currently included. For a 15-minute orientation, read the prose and diagrams in sections 1 through 6, 9 through 12, and 14. Use the exhaustive tables as references rather than reading each row sequentially. This document describes implemented behavior, including mismatches with existing documentation. It does not reproduce environment values or credentials.

## Table of contents

1. [Project summary](#1-project-summary)
2. [Monorepo map](#2-monorepo-map)
3. [Architecture diagram](#3-architecture-diagram)
4. [Workspace dependency graph](#4-workspace-dependency-graph)
5. [Tech stack](#5-tech-stack)
6. [Turborepo setup](#6-turborepo-setup)
7. [Data model](#7-data-model)
8. [API reference summary](#8-api-reference-summary)
9. [Authentication and authorization](#9-authentication-and-authorization)
10. [Core business flows](#10-core-business-flows)
11. [Frontend overview](#11-frontend-overview)
12. [Shared packages](#12-shared-packages)
13. [Environment variables](#13-environment-variables)
14. [Local development setup](#14-local-development-setup)
15. [Testing, linting, and CI](#15-testing-linting-and-ci)
16. [Build and deployment](#16-build-and-deployment)
17. [Conventions](#17-conventions)
18. [Known gaps and risks](#18-known-gaps-and-risks)
19. [Glossary](#19-glossary)
20. [How to keep this file current](#how-to-keep-this-file-current)

## 1. Project summary

Handigo connects customers with local home-service technicians. Customers create service requests with a category, location, and PKR budget; technicians submit priced bids; customers accept an offer, discuss the job, confirm completion, and rate it. Administrators review identity documents, accounts, disputes, and reports. The product has a Next.js website and an Expo mobile app, backed by a separate HTTP API, Socket.IO server, PostgreSQL database, Redis, and background workers. (apps/http/src/services/service-request.service.ts, apps/http/src/services/bid.service.ts, apps/http/src/services/contract.service.ts, apps/http/src/services/rating.service.ts, packages/db/prisma/schema.prisma, docker-compose.yml)

- **Customer:** posts requests, chooses bids, manages conversations and addresses, confirms completion, submits ratings and disputes. (apps/http/src/routes/customer-profile.routes.ts, apps/http/src/routes/bid.routes.ts, apps/http/src/routes/contract.routes.ts)
- **Technician:** maintains a professional profile, service categories, availability and location; uploads verification documents; discovers jobs, bids, and requests completion. UI copy also calls this role professional or pro. (apps/http/src/routes/technician-profile.routes.ts, apps/web/src/app/(main)/t)
- **Admin:** manages account status, verification review, dispute resolution, category mutations, and report review. An interactive CLI creates verified admin accounts. (apps/http/src/routes/admin.routes.ts, apps/http/src/routes/report.routes.ts, packages/db/scripts/create-admin.ts)

## 2. Monorepo map

The workspace globs are `apps/*` and `packages/*`, with 13 package manifests. There is no shared UI workspace. (package.json)

```text
handigo/
  apps/
    http/                  Express REST API and business services
    mobile/                Expo Router customer and technician app
    tests/                 Mostly empty separate test workspace
    web/                   Next.js public, customer, technician, admin UI
    worker/                BullMQ domain, email, push, upload, maintenance jobs
    ws/                    Socket.IO authentication, rooms, live delivery
  packages/
    db/                    Prisma schema, migrations, client, seed/admin scripts
    eslint-config/         Reusable lint presets
    events/                Redis event bus and typed event payloads
    jobs/                  BullMQ queue contracts and enqueue client
    logger/                Winston application and HTTP logging
    typescript-config/     Shared compiler configuration presets
    validations/           Zod request schemas
  design-system/
    pages/                 Page-specific design guidance
    MASTER.md              Web design-system authority
  docs/
    redesign/              Inventory, audits, implementation notes, follow-ups
  nginx/
    default.conf           Web, API and Socket.IO reverse proxy
  scripts/
    redesign-*             Redesign checks, lint launcher, token utilities
  package.json             Workspace declarations and root commands
  bun.lock                 Dependency lockfile
  bunfig.toml              Hoisted linker setting
  turbo.json               Task graph and caching
  docker-compose.yml       Redis and application service topology
  AGENTS.md                Repository agent instructions
  README.md                Starter documentation with stale workspace names
  TODO.md                  Product backlog
```

Annotations above come from the corresponding manifests, entry points, and directory contents; root configuration is in `package.json`, `bunfig.toml`, `turbo.json`, and `docker-compose.yml`.

| Name                    | Path                       | Type    | Purpose                                                  | Key dependencies                                                                                                                                                          |
| ----------------------- | -------------------------- | ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| http                    | apps/http                  | app     | REST API, authorization, business operations             | @handigo/db *, @handigo/events *, @handigo/jobs *, logger *, validations *, express ^5.2.1, bcrypt ^6.0.0, jsonwebtoken ^9.0.3 (apps/http/package.json)                   |
| mobile                  | apps/mobile                | app     | Expo native customer and technician interface            | expo ~57.0.23, expo-router ~57.0.21, react-native 0.86.3, react 19.2.3, @tanstack/react-query ^5.102.8, axios ^1.20.0, socket.io-client ^4.8.3 (apps/mobile/package.json) |
| tests                   | apps/tests                 | app     | Separate test scaffold; no test runner script            | axios ^1.20.0 (apps/tests/package.json)                                                                                                                                   |
| web                     | apps/web                   | app     | Next.js public and role-based browser interface          | next 16.3.3, react 19.2.8, @tanstack/react-query ^5.102.7, @tanstack/react-form ^1.33.5, react-aria-components ^1.20.0, zod ^4.4.3, axios ^1.20.0 (apps/web/package.json) |
| worker                  | apps/worker                | app     | Queued domain, email, push, upload and maintenance tasks | @handigo/db *, @handigo/events *, @handigo/jobs *, bullmq ^6.3.2, cloudinary ^2.11.0, dotenv ^17.4.2, ioredis ^6.0.0, resend ^6.24.0 (apps/worker/package.json)           |
| @handigo/ws             | apps/ws                    | app     | Socket.IO live events, rooms and presence                | @handigo/db *, @handigo/events *, express ^5.2.1, jsonwebtoken ^9.0.3, logger *, socket.io ^4.8.3 (apps/ws/package.json)                                                  |
| @handigo/db             | packages/db                | package | Prisma client, schema, migrations and CLI utilities      | @prisma/adapter-pg ^7.10.0, @prisma/client ^7.10.0, @types/pg ^8.23.1, pg ^8.23.0 (packages/db/package.json)                                                              |
| @repo/eslint-config     | packages/eslint-config     | package | Exported ESLint configuration presets                    | No runtime dependencies declared (packages/eslint-config/package.json)                                                                                                    |
| @handigo/events         | packages/events            | package | Typed Redis pub/sub domain event transport               | ioredis ^6.0.0 (packages/events/package.json)                                                                                                                             |
| @handigo/jobs           | packages/jobs              | package | BullMQ queue contracts and enqueue helpers               | @handigo/events *, bullmq ^6.3.2, ioredis ^6.0.0 (packages/jobs/package.json)                                                                                             |
| logger                  | packages/logger            | package | Shared structured and HTTP logging                       | @types/morgan ^1.9.10, @types/winston ^2.4.4, morgan ^1.11.0, winston ^3.19.0 (packages/logger/package.json)                                                              |
| @repo/typescript-config | packages/typescript-config | package | Reusable TypeScript configuration presets                | No runtime dependencies declared (packages/typescript-config/package.json)                                                                                                |
| validations             | packages/validations       | package | Shared Zod schemas and inferred input types              | No runtime dependencies declared (packages/validations/package.json)                                                                                                      |

## 3. Architecture diagram

HTTP owns business writes. It enqueues work in Redis; the worker persists notifications and publishes typed domain events. The socket server subscribes to Redis and emits to authenticated user and conversation rooms. Web and mobile use HTTP for mutations and Socket.IO for live updates. (apps/http/src/app.ts, packages/jobs/src/client.ts, packages/events/src/event-bus.ts, apps/worker/src/domain.ts, apps/worker/src/notification.ts, apps/ws/src/events/index.ts, apps/ws/src/socket/index.ts)

```mermaid
flowchart LR
  Browser[Web browser] --> Web[Next.js web]
  Mobile[Expo mobile] --> HTTP[Express HTTP API]
  Web --> HTTP
  Browser <-->|Socket.IO| WS[Socket server]
  Mobile <-->|Socket.IO| WS
  HTTP --> DBPkg[Prisma DB package]
  Worker[BullMQ worker] --> DBPkg
  WS --> DBPkg
  DBPkg --> PG[(PostgreSQL with PostGIS)]
  HTTP --> Jobs[Jobs package]
  Jobs --> Redis[(Redis queues and pub/sub)]
  Worker <--> Redis
  WS <--> Redis
  HTTP <--> Redis
  Worker --> Cloudinary[Cloudinary uploads]
  Worker --> Resend[Resend email]
  Worker --> Expo[Expo push service]
  HTTP --> GoogleMaps[Google reverse geocoding]
  HTTP <--> OAuth[Google Facebook Apple identity]
  HTTP --> Sentry[Sentry]
  Web --> Sentry
```

Redis also backs the HTTP user cache and conversation-action limiter. Uploads first land on local disk, then a file queue uploads them to Cloudinary; Docker shares the upload volume between HTTP and worker. PostgreSQL is external to Compose. (apps/http/src/services/cache/user-cache.service.ts, apps/http/src/middlewares/conversation-action-rate-limit.ts, apps/http/src/middlewares/upload.ts, apps/worker/src/index.ts, docker-compose.yml)

Payments, SMS, and AI integrations: **Not found in repo**. A payment validation module exists but has no payment model, mounted route, or processing service. (packages/validations/src/schema/payment.ts, packages/db/prisma/schema.prisma, apps/http/src/routes/index.ts)

## 4. Workspace dependency graph

This graph uses manifest dependencies, devDependencies, and peerDependencies only. Solid arrows are dependencies; dashed arrows are development or peer dependencies. Frontend and test workspaces do not declare internal package dependencies. (apps/_/package.json, packages/_/package.json)

```mermaid
flowchart LR
  W0["http"]
  W1["mobile"]
  W2["tests"]
  W3["web"]
  W4["worker"]
  W5["@handigo/ws"]
  W6["@handigo/db"]
  W7["@repo/eslint-config"]
  W8["@handigo/events"]
  W9["@handigo/jobs"]
  W10["logger"]
  W11["@repo/typescript-config"]
  W12["validations"]
  W0 --> W6
  W0 --> W8
  W0 --> W9
  W0 --> W10
  W0 --> W12
  W4 --> W6
  W4 --> W8
  W4 --> W9
  W4 -.-> W10
  W5 --> W6
  W5 --> W8
  W5 --> W10
  W9 --> W8
  W12 -.-> W6
```

The API imports shared validations by package name. The admin CLI additionally imports validation code through a relative path. Lint/compiler preset packages exist, but workspace manifests do not declare consumers of those presets. (apps/http/src/routes/auth.routes.ts, packages/db/scripts/create-admin.ts, packages/eslint-config/package.json, packages/typescript-config/package.json)

## 5. Tech stack

Versions are declared ranges or pins, not claims that all workspaces resolve the same version. `bun.lock` is the resolution authority.

| Layer                       | Implementation and declared version                                                                                | Reference                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Runtime and package manager | Bun `1.3.14` pinned; Node `>=22.23.1`; installed Bun during checks was `1.4.2`                                     | package.json, apps/mobile/eas.json                                                                                   |
| Orchestration               | Turborepo `^2.10.12`; installed CLI reported `2.11.5`                                                              | package.json, node_modules/turbo/package.json                                                                        |
| Language                    | TypeScript `7.0.2` at root; mobile `~6.0.3`; other manifests contain older peer ranges                             | package.json, apps/mobile/package.json, packages/validations/package.json                                            |
| HTTP                        | Express `^5.2.1`, Helmet `^8.3.0`, Multer `^2.3.0`                                                                 | apps/http/package.json                                                                                               |
| Website                     | Next.js `16.3.3`, React `19.2.8`, MDX `3.1.1`, React Compiler                                                      | apps/web/package.json, apps/web/next.config.ts                                                                       |
| Mobile                      | Expo `~57.0.23`, Expo Router `~57.0.21`, React Native `0.86.3`, React `19.2.3`                                     | apps/mobile/package.json                                                                                             |
| Database                    | PostgreSQL with PostGIS; Prisma and Prisma PG adapter `^7.10.0` in DB package; root Prisma range `7`; pg `^8.23.0` | packages/db/package.json, packages/db/prisma/schema.prisma, package.json                                             |
| Redis and jobs              | ioredis `^6.0.0`, BullMQ `^6.3.2`, Socket.IO `^4.8.3`                                                              | packages/events/package.json, packages/jobs/package.json, apps/ws/package.json                                       |
| Web styling and UI          | Tailwind CSS `4`, React Aria Components `^1.20.0`, Lucide React `^1.34.0`, Sonner `^2.0.8`, Motion `^13.1.1`       | apps/web/package.json, apps/web/src/app/globals.css                                                                  |
| Mobile UI                   | Local React Native components, Lucide Native `^1.46.0`, Reanimated `4.5.1`                                         | apps/mobile/package.json, apps/mobile/src/components/ui                                                              |
| Client data                 | TanStack Query web `^5.102.7`, mobile `^5.102.8`; Axios `^1.20.0`; local session stores                            | apps/web/package.json, apps/mobile/package.json, apps/web/src/lib/session.ts, apps/mobile/src/lib/session.ts         |
| Forms and validation        | TanStack Form `^1.33.5` in web, local form state in mobile, Zod `^4.4.3` at root/web                               | apps/web/package.json, packages/validations/src/index.ts, apps/mobile/src/components/profile/profile-form-screen.tsx |
| Identity                    | bcrypt `^6.0.0`, jsonwebtoken `^9.0.3`, Passport `^0.7.0`, jose `^6.2.12`                                          | apps/http/package.json                                                                                               |
| External delivery           | Cloudinary `^2.11.0`, Resend `^6.24.0`, Expo push HTTP API                                                         | apps/worker/package.json, apps/worker/src/push.ts                                                                    |
| Logging and monitoring      | Winston `^3.19.0`, Morgan `^1.11.0` declared; Sentry Bun `^10.74.0` and Next SDK                                   | packages/logger/package.json, apps/http/package.json, apps/web/package.json                                          |
| Testing                     | Bun test; Jest `^30.5.0` declared in largely empty tests workspace                                                 | apps/worker/package.json, apps/ws/src/socket/index.test.ts, apps/tests/package.json                                  |
| Lint and formatting         | ESLint web `9`, shared preset `10.9.1`, Expo lint, Prettier `3.9.6`                                                | apps/web/package.json, apps/mobile/package.json, packages/eslint-config/package.json, package.json                   |

## 6. Turborepo setup

Installed-version documentation was consulted in `node_modules/turbo/docs/README.md` and the task-configuration/running-task pages. Turbo runs package scripts with matching names; declaring a root task does not create missing workspace scripts. (node_modules/turbo/docs, turbo.json, apps/*/package.json)

| Task          | dependsOn      | Inputs and outputs                                                                                     | Cache behavior                     |
| ------------- | -------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| `build`       | `^build`       | Inputs: `$TURBO_DEFAULT$`, `.env*`; outputs: `.next/**`, excluding `.next/cache/**` and `.next/dev/**` | Default caching enabled            |
| `lint`        | `^lint`        | Default inputs; no output files declared                                                               | Default caching enabled            |
| `check-types` | `^check-types` | Default inputs; no output files declared                                                               | Default caching enabled            |
| `dev`         | None           | No outputs declared                                                                                    | `cache: false`, `persistent: true` |

All task settings above are from `turbo.json`. `^task` runs that task in dependency workspaces before the current workspace. Root task UI is `tui`. Remote-cache configuration, explicit environment-variable hashing declarations, and global dependency declarations: **Not found in repo**. Local `.turbo` artifacts are ignored. Backend `dist/**` outputs are not declared, so cache hits cannot restore those bundles. (turbo.json, .gitignore)

Exact root commands: `bun run dev`, `bun run build`, `bun run lint`, `bun run check-types`. On Windows use `bun.cmd` if the PowerShell shim is blocked. Examples for a single registered task: `bunx turbo run dev --filter=http`, `bunx turbo run build --filter=web`, `bunx turbo run lint --filter=mobile`, `bunx turbo run check-types --filter=worker`. (package.json, apps/http/package.json, apps/web/package.json, apps/mobile/package.json, apps/worker/package.json)

Only worker declares `check-types`. HTTP and WS instead declare `typecheck`; web/mobile have no typecheck script. Root `check-types` therefore does not validate the whole monorepo. No `test`, `typecheck`, `generate`, `migrate`, or `seed` task is configured in Turbo. Invoke those workspace scripts directly, for example `bun run --cwd apps/http typecheck`, `bun run --cwd packages/db generate`, and `bun run --cwd apps/worker test`. HTTP `prebuild` and `pretypecheck` generate Prisma code. (turbo.json, apps/http/package.json, apps/ws/package.json, apps/worker/package.json, packages/db/package.json)

Mobile's development script is named `start`, so root `dev` does not start Expo. Root `build` builds web and the three backend apps that have build scripts; mobile uses EAS or native Expo commands separately. (apps/mobile/package.json, apps/http/package.json, apps/ws/package.json, apps/worker/package.json, apps/web/package.json)

## 7. Data model

All 23 Prisma models and 12 enums are listed below. IDs are generally UUID strings, monetary fields use `Decimal(10,2)`, and geography fields are Prisma `Unsupported` types accessed with SQL. Relation names sometimes identify profiles rather than users: request `customerId` and `technicianId` refer to profile IDs. (packages/db/prisma/schema.prisma)

| Domain               | Model                   | Stored fields                                                                                                                                                                                                                                                                                                                                                                   | Relations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source                           |
| -------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Accounts             | User                    | id: String primary key; firstName: String; lastName: String; email: String unique; avatarUrl: String?; passwordHash: String?; emailVerified: Boolean; status: UserStatus; authProvider: AuthProvider; hadOnboarded: Boolean; termsAcceptedAt: DateTime?; ageConfirmedAt: DateTime?; termsVersion: String?; role: Role; createdAt: DateTime; updatedAt: DateTime                 | refreshTokens: RefreshToken[]; socialAccounts: SocialAccount[]; addresses: Address[]; pushTokens: PushToken[]; notifications: Notification[]; notificationPreference: NotificationPreference?; messages: Message[]; conversationParticipations: ConversationParticipant[]; customerProfile: CustomerProfile?; technicianProfile: TechnicianProfile?; verificationReviews: Verification[]; disputesOpened: Dispute[]; disputesResolved: Dispute[]; deletionRequest: AccountDeletionRequest?; reportsFiled: Report[]; reportsReviewed: Report[] | packages/db/prisma/schema.prisma |
| Accounts             | AccountDeletionRequest  | id: String primary key; userId: String unique; status: AccountDeletionStatus; requestedAt: DateTime; scheduledFor: DateTime; cancelledAt: DateTime?; completedAt: DateTime?; updatedAt: DateTime                                                                                                                                                                                | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Moderation           | Report                  | id: String primary key; reporterId: String; targetType: ReportTargetType; targetId: String; reason: String; details: String; status: ReportStatus; resolution: String?; reviewedById: String?; reviewedAt: DateTime?; createdAt: DateTime; updatedAt: DateTime                                                                                                                  | reporter: User; reviewedBy: User?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | packages/db/prisma/schema.prisma |
| Accounts             | SocialAccount           | id: String primary key; userId: String; provider: AuthProvider; providerAccountId: String; createdAt: DateTime                                                                                                                                                                                                                                                                  | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Accounts             | Address                 | id: String primary key; userId: String; label: String; isPrimary: Boolean; street: String; city: String; state: String; zipCode: String; country: String; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                              | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Profiles and catalog | CustomerProfile         | id: String primary key; userId: String unique; phone: String; location: Unsupported("geography(Point,4326)")?; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                                                         | user: User; serviceRequests: ServiceRequest[]; ratings: Rating[]                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | packages/db/prisma/schema.prisma |
| Profiles and catalog | TechnicianProfile       | id: String primary key; userId: String unique; bio: String; experienceYears: Int; serviceRadiusInKm: Float; availabilityStatus: Boolean; phone: String?; currentLocation: Unsupported("geography(Point,4326)")?; createdAt: DateTime; updatedAt: DateTime                                                                                                                       | user: User; serviceRequests: ServiceRequest[]; bids: Bid[]; verification: Verification?; serviceCategories: ServiceCategory[]; ratings: Rating[]                                                                                                                                                                                                                                                                                                                                                                                              | packages/db/prisma/schema.prisma |
| Profiles and catalog | Verification            | id: String primary key; technicianId: String unique; status: VerificationStatus; documentUrls: String[]; rejectionReason: String?; reviewedById: String?; submittedAt: DateTime; reviewedAt: DateTime?; createdAt: DateTime; updatedAt: DateTime                                                                                                                                | technician: TechnicianProfile; reviewedBy: User?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | packages/db/prisma/schema.prisma |
| Jobs and agreements  | ServiceRequest          | id: String primary key; customerId: String; technicianId: String?; serviceCategoryId: String; title: String; description: String; budget: Decimal (10,2); urgencyLevel: UrgencyLevel; status: ServiceStatus; jobLocation: Unsupported("geography(Point,4326)")?; requestedAt: DateTime; bidDeadline: DateTime; completedAt: DateTime?; createdAt: DateTime; updatedAt: DateTime | customer: CustomerProfile; technician: TechnicianProfile?; serviceCategory: ServiceCategory; dispute: Dispute?; contract: Contract?; bids: Bid[]; rating: Rating?; conversation: Conversation?                                                                                                                                                                                                                                                                                                                                                | packages/db/prisma/schema.prisma |
| Profiles and catalog | ServiceCategory         | id: String primary key; name: String; description: String; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                                                                                                             | serviceRequests: ServiceRequest[]; technicians: TechnicianProfile[]                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | packages/db/prisma/schema.prisma |
| Jobs and agreements  | Bid                     | id: String primary key; serviceRequestId: String; technicianId: String; amount: Decimal (10,2); bidStatus: BidStatus; message: String?; expiresAt: DateTime; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                           | serviceRequest: ServiceRequest; technician: TechnicianProfile; contract: Contract?                                                                                                                                                                                                                                                                                                                                                                                                                                                            | packages/db/prisma/schema.prisma |
| Jobs and agreements  | Contract                | id: String primary key; serviceRequestId: String unique; acceptedBidId: String? unique; terms: String; agreedAmount: Decimal? (10,2); status: ContractStatus; startDate: DateTime; endDate: DateTime?; completionRequestedAt: DateTime?; completedAt: DateTime?; createdAt: DateTime; updatedAt: DateTime                                                                       | serviceRequest: ServiceRequest; acceptedBid: Bid?                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | packages/db/prisma/schema.prisma |
| Jobs and agreements  | Rating                  | id: String primary key; serviceRequestId: String unique; rating: Int; feedback: String?; customerProfileId: String; technicianProfileId: String; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                       | serviceRequest: ServiceRequest; customerProfile: CustomerProfile; technicianProfile: TechnicianProfile                                                                                                                                                                                                                                                                                                                                                                                                                                        | packages/db/prisma/schema.prisma |
| Communication        | Notification            | id: String primary key; userId: String; type: String; title: String; body: String; data: Json; deduplicationKey: String unique; readAt: DateTime?; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                     | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Communication        | PushToken               | id: String primary key; userId: String; token: String unique; platform: String; deviceId: String; appVersion: String; role: Role; isActive: Boolean; lastSeenAt: DateTime; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                             | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Communication        | NotificationPreference  | userId: String primary key; jobs: Boolean; bids: Boolean; messages: Boolean; payments: Boolean; verification: Boolean; marketing: Boolean; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                             | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Communication        | Conversation            | id: String primary key; serviceRequestId: String? unique; directKey: String? unique; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                                                                                   | serviceRequest: ServiceRequest?; participants: ConversationParticipant[]; messages: Message[]                                                                                                                                                                                                                                                                                                                                                                                                                                                 | packages/db/prisma/schema.prisma |
| Communication        | ConversationParticipant | id: String primary key; conversationId: String; userId: String; lastReadAt: DateTime?; pinnedAt: DateTime?; clearedAt: DateTime?; markedUnread: Boolean; joinedAt: DateTime; leftAt: DateTime?; updatedAt: DateTime                                                                                                                                                             | conversation: Conversation; user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | packages/db/prisma/schema.prisma |
| Communication        | Message                 | id: String primary key; conversationId: String; senderId: String; content: String; deliveredAt: DateTime?; readAt: DateTime?; createdAt: DateTime                                                                                                                                                                                                                               | conversation: Conversation; sender: User; attachments: MessageAttachment[]                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Communication        | MessageAttachment       | id: String primary key; messageId: String; url: String; publicId: String?; name: String; mimeType: String; size: Int; createdAt: DateTime                                                                                                                                                                                                                                       | message: Message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | packages/db/prisma/schema.prisma |
| Moderation           | Dispute                 | id: String primary key; serviceRequestId: String unique; openedById: String; reason: String; status: DisputeStatus; resolution: String?; resolvedById: String?; resolvedAt: DateTime?; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                 | serviceRequest: ServiceRequest; openedBy: User; resolvedBy: User?                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | packages/db/prisma/schema.prisma |
| Accounts             | RefreshToken            | id: String primary key; userId: String; token: String unique; expiresAt: DateTime; createdAt: DateTime; updatedAt: DateTime                                                                                                                                                                                                                                                     | user: User                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | packages/db/prisma/schema.prisma |
| Accounts             | VerificationToken       | identifier: String; token: String unique; expires: DateTime                                                                                                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | packages/db/prisma/schema.prisma |

| Enum                  | Values                                                     | Source                           |
| --------------------- | ---------------------------------------------------------- | -------------------------------- |
| AuthProvider          | APPLE, GOOGLE, FACEBOOK, GITHUB, EMAIL                     | packages/db/prisma/schema.prisma |
| UserStatus            | ACTIVE, SUSPENDED, DEACTIVATED                             | packages/db/prisma/schema.prisma |
| VerificationStatus    | PENDING, APPROVED, REJECTED                                | packages/db/prisma/schema.prisma |
| Role                  | CUSTOMER, TECHNICIAN, ADMIN                                | packages/db/prisma/schema.prisma |
| ServiceStatus         | PENDING, IN_PROGRESS, COMPLETED, CANCELLED                 | packages/db/prisma/schema.prisma |
| BidStatus             | PENDING, ACCEPTED, REJECTED                                | packages/db/prisma/schema.prisma |
| ContractStatus        | ACTIVE, COMPLETION_REQUESTED, COMPLETED                    | packages/db/prisma/schema.prisma |
| DisputeStatus         | OPEN, UNDER_REVIEW, RESOLVED, REJECTED, CANCELLED          | packages/db/prisma/schema.prisma |
| AccountDeletionStatus | PENDING, CANCELLED, COMPLETED                              | packages/db/prisma/schema.prisma |
| ReportStatus          | OPEN, UNDER_REVIEW, RESOLVED, DISMISSED                    | packages/db/prisma/schema.prisma |
| ReportTargetType      | USER, MESSAGE, RATING, SERVICE_REQUEST, TECHNICIAN_PROFILE | packages/db/prisma/schema.prisma |
| UrgencyLevel          | LOW, MEDIUM, HIGH                                          | packages/db/prisma/schema.prisma |

```mermaid
erDiagram
  User ||--o| CustomerProfile : has
  User ||--o| TechnicianProfile : has
  User ||--o{ SocialAccount : links
  User ||--o{ Address : owns
  User ||--o{ RefreshToken : authenticates
  CustomerProfile ||--o{ ServiceRequest : posts
  ServiceCategory ||--o{ ServiceRequest : categorizes
  TechnicianProfile }o--o{ ServiceCategory : provides
  TechnicianProfile ||--o| Verification : submits
  TechnicianProfile o|--o{ ServiceRequest : assigned
  ServiceRequest ||--o{ Bid : receives
  TechnicianProfile ||--o{ Bid : sends
  ServiceRequest ||--o| Contract : records
  Bid o|--o| Contract : accepted
  ServiceRequest ||--o| Rating : reviewed
  CustomerProfile ||--o{ Rating : writes
  TechnicianProfile ||--o{ Rating : receives
  ServiceRequest o|--o| Conversation : discussed
  Conversation ||--o{ ConversationParticipant : includes
  User ||--o{ ConversationParticipant : participates
  Conversation ||--o{ Message : contains
  User ||--o{ Message : sends
  Message ||--o{ MessageAttachment : attaches
  ServiceRequest ||--o| Dispute : disputed
  User ||--o{ Notification : receives
  User ||--o{ PushToken : registers
  User ||--o| NotificationPreference : configures
  User ||--o{ Report : files
  User ||--o| AccountDeletionRequest : requests
```

Explicit schema indexes and compound constraints:

| Model                   | Explicit indexes and uniqueness                                                                                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| User                    | `email @unique`; `@@index([email])`                                                                                                                   |
| AccountDeletionRequest  | `userId @unique`; `@@index([status, scheduledFor])`                                                                                                   |
| Report                  | `@@index([reporterId, createdAt])`; `@@index([targetType, targetId])`; `@@index([status, createdAt])`                                                 |
| SocialAccount           | `@@unique([provider, providerAccountId])`; `@@unique([userId, provider])`; `@@index([userId])`                                                        |
| Address                 | `@@index([userId, isPrimary])`; `@@index([userId, createdAt])`                                                                                        |
| CustomerProfile         | `userId @unique`; `@@index([userId])`                                                                                                                 |
| TechnicianProfile       | `userId @unique`; `@@index([userId])`                                                                                                                 |
| Verification            | `technicianId @unique`; `@@index([technicianId])`; `@@index([status])`                                                                                |
| ServiceRequest          | `@@index([customerId])`; `@@index([technicianId])`                                                                                                    |
| ServiceCategory         | `@@map("Service")`                                                                                                                                    |
| Bid                     | `@@unique([serviceRequestId, technicianId])`; `@@index([serviceRequestId])`; `@@index([technicianId])`                                                |
| Contract                | `serviceRequestId @unique`; `acceptedBidId @unique`; `@@index([serviceRequestId])`                                                                    |
| Rating                  | `serviceRequestId @unique`; `@@index([serviceRequestId])`                                                                                             |
| Notification            | `deduplicationKey @unique`; `@@index([userId, readAt, createdAt])`                                                                                    |
| PushToken               | `token @unique`; `@@index([userId])`; `@@index([userId, isActive])`                                                                                   |
| NotificationPreference  | No explicit secondary index/unique constraint                                                                                                         |
| Conversation            | `serviceRequestId @unique`; `directKey @unique`                                                                                                       |
| ConversationParticipant | `@@unique([conversationId, userId])`; `@@index([conversationId])`; `@@index([userId])`; `@@index([userId, pinnedAt])`; `@@index([userId, clearedAt])` |
| Message                 | `@@index([conversationId, createdAt])`; `@@index([senderId])`                                                                                         |
| MessageAttachment       | `@@index([messageId])`                                                                                                                                |
| Dispute                 | `serviceRequestId @unique`; `@@index([serviceRequestId])`; `@@index([openedById])`; `@@index([resolvedById])`; `@@index([status, createdAt])`         |
| RefreshToken            | `token @unique`; `@@index([userId])`                                                                                                                  |
| VerificationToken       | `token @unique`; `@@index([identifier])`                                                                                                              |

Source: packages/db/prisma/schema.prisma. Primary keys also supply their own indexes.

The geography fields are customer `location`, technician `currentLocation`, and request `jobLocation`. PostGIS uses SRID 4326, longitude first, and meter-distance queries. The schema enables `postgresqlExtensions`; migrations create `postgis`. No GiST spatial index was found in migrations or schema. (packages/db/prisma/schema.prisma, packages/db/prisma/migrations, apps/http/src/services/service-request.service.ts, apps/http/src/services/technician-profile.service.ts)

There is no general `deletedAt` soft-delete field. Requests and bids can be physically deleted. Conversation clearing is per participant through `clearedAt`; account deletion is delayed and anonymizes the user while removing selected related records. `Report.targetId` is polymorphic and is not a foreign key. `VerificationToken.identifier` is not a user FK. Many user-child and request-child relations cascade; optional reviewer/assignment relations use nullable references. (packages/db/prisma/schema.prisma, apps/http/src/services/conversation.service.ts, apps/http/src/services/account-deletion.service.ts, apps/worker/src/maintenance.ts)

The 42 checked-in migration directories include schema evolution and repeated bid-expiry-default updates. `prisma.config.ts` uses `DIRECT_URL` exclusively for migrations; runtime Prisma uses the pooled URL through `pg.Pool` and `PrismaPg`. Generated client output is `packages/db/generated/prisma`. (packages/db/prisma/migrations, packages/db/prisma.config.ts, packages/db/src/index.ts)

Seed implementation `packages/db/scripts/seed.ts` upserts fixed-ID categories: Plumbing, Electrical, HVAC, Carpentry, Painting, Appliance Repair, Cleaning, Landscaping, Pest Control, Locksmith. It creates no test users. The package `seed` script instead points to absent `prisma/seed.ts`, and Prisma config has no seed hook. Run `bun run --cwd packages/db scripts/seed.ts` until that script mismatch is repaired. (packages/db/scripts/seed.ts, packages/db/package.json, packages/db/prisma.config.ts)

## 8. API reference summary

The following 106 Express route registrations use default prefix `/api/v1`, configurable by `API_PREFIX`. An authenticated route with no role restriction still applies service-level ownership/participant checks where implemented. The table shows route-level roles, not permission to inspect every record. (apps/http/src/routes/index.ts, apps/http/src/middlewares/authenticate.ts, apps/http/src/middlewares/requireRole.ts)

### Healthcheck

| Method | Path                | Auth | Role   | Purpose | Source                                     |
| ------ | ------------------- | ---- | ------ | ------- | ------------------------------------------ |
| GET    | /api/v1/healthcheck | No   | Public | (.)     | apps/http/src/routes/healthcheck.routes.ts |

### Auth

| Method | Path                                  | Auth | Role                   | Purpose                                                            | Source                              |
| ------ | ------------------------------------- | ---- | ---------------------- | ------------------------------------------------------------------ | ----------------------------------- |
| POST   | /api/v1/auth/register                 | No   | Public                 | Register (AuthController.register)                                 | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/login                    | No   | Public                 | Login (AuthController.login)                                       | apps/http/src/routes/auth.routes.ts |
| GET    | /api/v1/auth/oauth/:provider          | No   | Public                 | Start social login (AuthController.startSocialLogin)               | apps/http/src/routes/auth.routes.ts |
| GET    | /api/v1/auth/oauth/:provider/callback | No   | Public                 | Social login callback (AuthController.socialLoginCallback)         | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/oauth/:provider/callback | No   | Public                 | Social login callback (AuthController.socialLoginCallback)         | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/oauth/exchange           | No   | Public                 | Exchange social login (AuthController.exchangeSocialLogin)         | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/apple/native/nonce       | No   | Public                 | Create apple native nonce (AuthController.createAppleNativeNonce)  | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/apple/native             | No   | Public                 | Native apple login (AuthController.nativeAppleLogin)               | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/refresh                  | No   | Public                 | Refresh tokens (AuthController.refreshTokens)                      | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/verify-email             | No   | Public                 | Verify email (AuthController.verifyEmail)                          | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/password-reset           | No   | Public                 | Request password reset (AuthController.requestPasswordReset)       | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/password-reset/confirm   | No   | Public                 | Confirm password reset (AuthController.confirmPasswordReset)       | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/logout                   | Yes  | Any authenticated role | Logout (AuthController.logout)                                     | apps/http/src/routes/auth.routes.ts |
| GET    | /api/v1/auth/me                       | Yes  | Any authenticated role | Get me (AuthController.getMe)                                      | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/change-password          | Yes  | Any authenticated role | Change password (AuthController.changePassword)                    | apps/http/src/routes/auth.routes.ts |
| PUT    | /api/v1/auth/update-account           | Yes  | Any authenticated role | Update account (AuthController.updateAccount)                      | apps/http/src/routes/auth.routes.ts |
| PUT    | /api/v1/auth/avatar                   | Yes  | Any authenticated role | Update avatar (AuthController.updateAvatar)                        | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/verify-email/resend      | Yes  | Any authenticated role | Resend verification email (AuthController.resendVerificationEmail) | apps/http/src/routes/auth.routes.ts |
| GET    | /api/v1/auth/account-deletion         | Yes  | Any authenticated role | Get (AccountDeletionController.get)                                | apps/http/src/routes/auth.routes.ts |
| POST   | /api/v1/auth/account-deletion         | Yes  | Any authenticated role | Request (AccountDeletionController.request)                        | apps/http/src/routes/auth.routes.ts |
| DELETE | /api/v1/auth/account-deletion         | Yes  | Any authenticated role | Cancel (AccountDeletionController.cancel)                          | apps/http/src/routes/auth.routes.ts |

### Customer

| Method | Path             | Auth | Role     | Purpose                                   | Source                                          |
| ------ | ---------------- | ---- | -------- | ----------------------------------------- | ----------------------------------------------- |
| GET    | /api/v1/customer | Yes  | CUSTOMER | Get (CustomerProfileController.get)       | apps/http/src/routes/customer-profile.routes.ts |
| POST   | /api/v1/customer | Yes  | CUSTOMER | Create (CustomerProfileController.create) | apps/http/src/routes/customer-profile.routes.ts |
| PUT    | /api/v1/customer | Yes  | CUSTOMER | Update (CustomerProfileController.update) | apps/http/src/routes/customer-profile.routes.ts |
| DELETE | /api/v1/customer | Yes  | CUSTOMER | Delete (CustomerProfileController.delete) | apps/http/src/routes/customer-profile.routes.ts |

### Technician

| Method | Path                                     | Auth | Role       | Purpose                                                              | Source                                            |
| ------ | ---------------------------------------- | ---- | ---------- | -------------------------------------------------------------------- | ------------------------------------------------- |
| GET    | /api/v1/technician/search                | Yes  | CUSTOMER   | Search (TechnicianProfileController.search)                          | apps/http/src/routes/technician-profile.routes.ts |
| GET    | /api/v1/technician                       | Yes  | TECHNICIAN | Get (TechnicianProfileController.get)                                | apps/http/src/routes/technician-profile.routes.ts |
| POST   | /api/v1/technician                       | Yes  | TECHNICIAN | Create (TechnicianProfileController.create)                          | apps/http/src/routes/technician-profile.routes.ts |
| PUT    | /api/v1/technician                       | Yes  | TECHNICIAN | Update (TechnicianProfileController.update)                          | apps/http/src/routes/technician-profile.routes.ts |
| DELETE | /api/v1/technician                       | Yes  | TECHNICIAN | Delete (TechnicianProfileController.delete)                          | apps/http/src/routes/technician-profile.routes.ts |
| POST   | /api/v1/technician/verify                | Yes  | TECHNICIAN | Submit verification (TechnicianProfileController.submitVerification) | apps/http/src/routes/technician-profile.routes.ts |
| PATCH  | /api/v1/technician/verify/:userId/review | Yes  | ADMIN      | Review verification (TechnicianProfileController.reviewVerification) | apps/http/src/routes/technician-profile.routes.ts |

### Service Categories

| Method | Path                           | Auth | Role   | Purpose                                       | Source                                          |
| ------ | ------------------------------ | ---- | ------ | --------------------------------------------- | ----------------------------------------------- |
| GET    | /api/v1/service-categories     | No   | Public | Get all (ServiceCategoryController.getAll)    | apps/http/src/routes/service-category.routes.ts |
| GET    | /api/v1/service-categories/:id | No   | Public | Get by id (ServiceCategoryController.getById) | apps/http/src/routes/service-category.routes.ts |
| POST   | /api/v1/service-categories     | Yes  | ADMIN  | Create (ServiceCategoryController.create)     | apps/http/src/routes/service-category.routes.ts |
| PUT    | /api/v1/service-categories/:id | Yes  | ADMIN  | Update (ServiceCategoryController.update)     | apps/http/src/routes/service-category.routes.ts |
| DELETE | /api/v1/service-categories/:id | Yes  | ADMIN  | Delete (ServiceCategoryController.delete)     | apps/http/src/routes/service-category.routes.ts |

### Service Requests

| Method | Path                            | Auth | Role                   | Purpose                                           | Source                                         |
| ------ | ------------------------------- | ---- | ---------------------- | ------------------------------------------------- | ---------------------------------------------- |
| GET    | /api/v1/service-requests/nearby | Yes  | TECHNICIAN             | List nearby (ServiceRequestController.listNearby) | apps/http/src/routes/service-request.routes.ts |
| GET    | /api/v1/service-requests        | Yes  | Any authenticated role | List (ServiceRequestController.list)              | apps/http/src/routes/service-request.routes.ts |
| POST   | /api/v1/service-requests        | Yes  | CUSTOMER               | Create (ServiceRequestController.create)          | apps/http/src/routes/service-request.routes.ts |
| GET    | /api/v1/service-requests/:id    | Yes  | Any authenticated role | Get by id (ServiceRequestController.getById)      | apps/http/src/routes/service-request.routes.ts |
| PUT    | /api/v1/service-requests/:id    | Yes  | CUSTOMER               | Update (ServiceRequestController.update)          | apps/http/src/routes/service-request.routes.ts |
| DELETE | /api/v1/service-requests/:id    | Yes  | CUSTOMER               | Delete (ServiceRequestController.delete)          | apps/http/src/routes/service-request.routes.ts |

### Bids

| Method | Path                    | Auth | Role                   | Purpose                                                 | Source                             |
| ------ | ----------------------- | ---- | ---------------------- | ------------------------------------------------------- | ---------------------------------- |
| GET    | /api/v1/bids            | Yes  | TECHNICIAN, CUSTOMER   | List (BidController.list)                               | apps/http/src/routes/bid.routes.ts |
| GET    | /api/v1/bids/:id        | Yes  | Any authenticated role | Get by id (BidController.getById)                       | apps/http/src/routes/bid.routes.ts |
| POST   | /api/v1/bids/:id        | Yes  | TECHNICIAN             | Submit offer for service request (BidController.create) | apps/http/src/routes/bid.routes.ts |
| PUT    | /api/v1/bids/:id        | Yes  | TECHNICIAN             | Update (BidController.update)                           | apps/http/src/routes/bid.routes.ts |
| DELETE | /api/v1/bids/:id        | Yes  | TECHNICIAN             | Delete (BidController.delete)                           | apps/http/src/routes/bid.routes.ts |
| POST   | /api/v1/bids/:id/accept | Yes  | CUSTOMER               | Accept (BidController.accept)                           | apps/http/src/routes/bid.routes.ts |
| POST   | /api/v1/bids/:id/reject | Yes  | CUSTOMER               | Reject (BidController.reject)                           | apps/http/src/routes/bid.routes.ts |

### Conversations

| Method | Path                                                                    | Auth | Role                   | Purpose                                               | Source                                      |
| ------ | ----------------------------------------------------------------------- | ---- | ---------------------- | ----------------------------------------------------- | ------------------------------------------- |
| GET    | /api/v1/conversations                                                   | Yes  | Any authenticated role | List (ConversationController.list)                    | apps/http/src/routes/conversation.routes.ts |
| POST   | /api/v1/conversations                                                   | Yes  | Any authenticated role | Create (ConversationController.create)                | apps/http/src/routes/conversation.routes.ts |
| GET    | /api/v1/conversations/unread-count                                      | Yes  | Any authenticated role | Unread count (ConversationController.unreadCount)     | apps/http/src/routes/conversation.routes.ts |
| GET    | /api/v1/conversations/:id                                               | Yes  | Any authenticated role | Get by id (ConversationController.getById)            | apps/http/src/routes/conversation.routes.ts |
| GET    | /api/v1/conversations/:id/messages                                      | Yes  | Any authenticated role | List messages (ConversationController.listMessages)   | apps/http/src/routes/conversation.routes.ts |
| GET    | /api/v1/conversations/:id/messages/:messageId                           | Yes  | Any authenticated role | Get message (ConversationController.getMessage)       | apps/http/src/routes/conversation.routes.ts |
| GET    | /api/v1/conversations/:id/messages/:messageId/attachments/:attachmentId | Yes  | Any authenticated role | Get attachment (ConversationController.getAttachment) | apps/http/src/routes/conversation.routes.ts |
| POST   | /api/v1/conversations/:id/messages                                      | Yes  | Any authenticated role | Send message (ConversationController.sendMessage)     | apps/http/src/routes/conversation.routes.ts |
| PATCH  | /api/v1/conversations/:id/read                                          | Yes  | Any authenticated role | Mark as read (ConversationController.markAsRead)      | apps/http/src/routes/conversation.routes.ts |
| PATCH  | /api/v1/conversations/:id/unread                                        | Yes  | Any authenticated role | Mark as unread (ConversationController.markAsUnread)  | apps/http/src/routes/conversation.routes.ts |
| PUT    | /api/v1/conversations/:id/pin                                           | Yes  | Any authenticated role | Pin (ConversationController.pin)                      | apps/http/src/routes/conversation.routes.ts |
| DELETE | /api/v1/conversations/:id/pin                                           | Yes  | Any authenticated role | Unpin (ConversationController.unpin)                  | apps/http/src/routes/conversation.routes.ts |
| DELETE | /api/v1/conversations/:id                                               | Yes  | Any authenticated role | Remove (ConversationController.remove)                | apps/http/src/routes/conversation.routes.ts |

### Contracts

| Method | Path                                                   | Auth | Role                        | Purpose                                                   | Source                                  |
| ------ | ------------------------------------------------------ | ---- | --------------------------- | --------------------------------------------------------- | --------------------------------------- |
| GET    | /api/v1/contracts/:serviceRequestId                    | Yes  | CUSTOMER, TECHNICIAN, ADMIN | Get (ContractController.get)                              | apps/http/src/routes/contract.routes.ts |
| POST   | /api/v1/contracts/:serviceRequestId/request-completion | Yes  | TECHNICIAN                  | Request completion (ContractController.requestCompletion) | apps/http/src/routes/contract.routes.ts |
| POST   | /api/v1/contracts/:serviceRequestId/confirm-completion | Yes  | CUSTOMER                    | Confirm completion (ContractController.confirmCompletion) | apps/http/src/routes/contract.routes.ts |
| POST   | /api/v1/contracts/:serviceRequestId/reject-completion  | Yes  | CUSTOMER                    | Reject completion (ContractController.rejectCompletion)   | apps/http/src/routes/contract.routes.ts |

### Disputes

| Method | Path                        | Auth | Role                 | Purpose                           | Source                                 |
| ------ | --------------------------- | ---- | -------------------- | --------------------------------- | -------------------------------------- |
| GET    | /api/v1/disputes            | Yes  | CUSTOMER, TECHNICIAN | List (DisputeController.list)     | apps/http/src/routes/dispute.routes.ts |
| POST   | /api/v1/disputes            | Yes  | CUSTOMER, TECHNICIAN | Create (DisputeController.create) | apps/http/src/routes/dispute.routes.ts |
| GET    | /api/v1/disputes/:id        | Yes  | CUSTOMER, TECHNICIAN | Get (DisputeController.get)       | apps/http/src/routes/dispute.routes.ts |
| PATCH  | /api/v1/disputes/:id/cancel | Yes  | CUSTOMER, TECHNICIAN | Cancel (DisputeController.cancel) | apps/http/src/routes/dispute.routes.ts |

### Admin

| Method | Path                               | Auth | Role  | Purpose                                                  | Source                               |
| ------ | ---------------------------------- | ---- | ----- | -------------------------------------------------------- | ------------------------------------ |
| GET    | /api/v1/admin/dashboard            | Yes  | ADMIN | Dashboard (AdminController.dashboard)                    | apps/http/src/routes/admin.routes.ts |
| GET    | /api/v1/admin/users                | Yes  | ADMIN | List users (AdminController.listUsers)                   | apps/http/src/routes/admin.routes.ts |
| GET    | /api/v1/admin/users/:id            | Yes  | ADMIN | Get user (AdminController.getUser)                       | apps/http/src/routes/admin.routes.ts |
| PATCH  | /api/v1/admin/users/:id/status     | Yes  | ADMIN | Update user status (AdminController.updateUserStatus)    | apps/http/src/routes/admin.routes.ts |
| GET    | /api/v1/admin/verifications        | Yes  | ADMIN | List verifications (AdminController.listVerifications)   | apps/http/src/routes/admin.routes.ts |
| PATCH  | /api/v1/admin/verifications/:id    | Yes  | ADMIN | Review verification (AdminController.reviewVerification) | apps/http/src/routes/admin.routes.ts |
| GET    | /api/v1/admin/disputes             | Yes  | ADMIN | List disputes (AdminController.listDisputes)             | apps/http/src/routes/admin.routes.ts |
| GET    | /api/v1/admin/disputes/:id         | Yes  | ADMIN | Get dispute (AdminController.getDispute)                 | apps/http/src/routes/admin.routes.ts |
| PATCH  | /api/v1/admin/disputes/:id/review  | Yes  | ADMIN | Review dispute (AdminController.reviewDispute)           | apps/http/src/routes/admin.routes.ts |
| PATCH  | /api/v1/admin/disputes/:id/resolve | Yes  | ADMIN | Resolve dispute (AdminController.resolveDispute)         | apps/http/src/routes/admin.routes.ts |

### Addresses

| Method | Path                  | Auth | Role                   | Purpose                           | Source                                 |
| ------ | --------------------- | ---- | ---------------------- | --------------------------------- | -------------------------------------- |
| GET    | /api/v1/addresses     | Yes  | Any authenticated role | List (AddressController.list)     | apps/http/src/routes/address.routes.ts |
| POST   | /api/v1/addresses     | Yes  | Any authenticated role | Create (AddressController.create) | apps/http/src/routes/address.routes.ts |
| PUT    | /api/v1/addresses/:id | Yes  | Any authenticated role | Update (AddressController.update) | apps/http/src/routes/address.routes.ts |
| DELETE | /api/v1/addresses/:id | Yes  | Any authenticated role | Remove (AddressController.remove) | apps/http/src/routes/address.routes.ts |

### Geocoding

| Method | Path                      | Auth | Role                   | Purpose                               | Source                                   |
| ------ | ------------------------- | ---- | ---------------------- | ------------------------------------- | ---------------------------------------- |
| GET    | /api/v1/geocoding/reverse | Yes  | Any authenticated role | Reverse (GeocodingController.reverse) | apps/http/src/routes/geocoding.routes.ts |

### Notifications

| Method | Path                                  | Auth | Role                   | Purpose                                                            | Source                                      |
| ------ | ------------------------------------- | ---- | ---------------------- | ------------------------------------------------------------------ | ------------------------------------------- |
| GET    | /api/v1/notifications                 | Yes  | Any authenticated role | List (NotificationController.list)                                 | apps/http/src/routes/notification.routes.ts |
| POST   | /api/v1/notifications/test            | Yes  | Any authenticated role | Test (NotificationController.test)                                 | apps/http/src/routes/notification.routes.ts |
| GET    | /api/v1/notifications/unread-count    | Yes  | Any authenticated role | Unread count (NotificationController.unreadCount)                  | apps/http/src/routes/notification.routes.ts |
| GET    | /api/v1/notifications/app-badge-count | Yes  | Any authenticated role | App badge count (NotificationController.appBadgeCount)             | apps/http/src/routes/notification.routes.ts |
| PATCH  | /api/v1/notifications/:id/read        | Yes  | Any authenticated role | Mark read (NotificationController.markRead)                        | apps/http/src/routes/notification.routes.ts |
| POST   | /api/v1/notifications/read-all        | Yes  | Any authenticated role | Mark all read (NotificationController.markAllRead)                 | apps/http/src/routes/notification.routes.ts |
| GET    | /api/v1/notifications/preferences     | Yes  | Any authenticated role | Preferences (NotificationController.preferences)                   | apps/http/src/routes/notification.routes.ts |
| PUT    | /api/v1/notifications/preferences     | Yes  | Any authenticated role | Update preferences (NotificationController.updatePreferences)      | apps/http/src/routes/notification.routes.ts |
| POST   | /api/v1/notifications/push-token      | Yes  | Any authenticated role | Register push token (NotificationController.registerPushToken)     | apps/http/src/routes/notification.routes.ts |
| DELETE | /api/v1/notifications/push-token      | Yes  | Any authenticated role | Unregister push token (NotificationController.unregisterPushToken) | apps/http/src/routes/notification.routes.ts |
| POST   | /api/v1/notifications/push-tokens     | Yes  | Any authenticated role | Register push token (NotificationController.registerPushToken)     | apps/http/src/routes/notification.routes.ts |
| DELETE | /api/v1/notifications/push-tokens     | Yes  | Any authenticated role | Unregister push token (NotificationController.unregisterPushToken) | apps/http/src/routes/notification.routes.ts |
| DELETE | /api/v1/notifications/:id             | Yes  | Any authenticated role | Remove (NotificationController.remove)                             | apps/http/src/routes/notification.routes.ts |

### Ratings

| Method | Path                                               | Auth | Role                        | Purpose                                                       | Source                                |
| ------ | -------------------------------------------------- | ---- | --------------------------- | ------------------------------------------------------------- | ------------------------------------- |
| POST   | /api/v1/ratings                                    | Yes  | CUSTOMER                    | Create (RatingController.create)                              | apps/http/src/routes/rating.routes.ts |
| GET    | /api/v1/ratings/service-requests/:serviceRequestId | Yes  | CUSTOMER, TECHNICIAN, ADMIN | Get by service request (RatingController.getByServiceRequest) | apps/http/src/routes/rating.routes.ts |

### Reports

| Method | Path                      | Auth | Role                   | Purpose                                 | Source                                |
| ------ | ------------------------- | ---- | ---------------------- | --------------------------------------- | ------------------------------------- |
| POST   | /api/v1/reports           | Yes  | Any authenticated role | Create (ReportController.create)        | apps/http/src/routes/report.routes.ts |
| GET    | /api/v1/reports/mine      | Yes  | Any authenticated role | Mine (ReportController.mine)            | apps/http/src/routes/report.routes.ts |
| GET    | /api/v1/reports/admin     | Yes  | ADMIN                  | Admin list (ReportController.adminList) | apps/http/src/routes/report.routes.ts |
| PATCH  | /api/v1/reports/admin/:id | Yes  | ADMIN                  | Review (ReportController.review)        | apps/http/src/routes/report.routes.ts |

For `POST /bids/:id`, `id` is a **service request ID**. For get/update/delete/accept/reject bid operations it is a **bid ID**. Contract GET takes a request ID, while completion endpoints take a contract ID. Attachment GET authenticates conversation membership but the underlying storage URL is separate. Notification test creation is disabled in production. (apps/http/src/controllers/bid.controller.ts, apps/http/src/controllers/contract.controller.ts, apps/http/src/services/conversation.service.ts, apps/http/src/controllers/notification.controller.ts)

Other HTTP surfaces: WS exposes `GET /` metadata and the Socket.IO transport; web exposes robots and sitemap metadata; development fixture server routes are listed below. There is no Next.js API route module and `message.routes.ts` is empty and unmounted. (apps/ws/src/index.ts, apps/web/src/app/robots.ts, apps/web/src/app/sitemap.ts, apps/http/src/routes/message.routes.ts, apps/http/src/routes/index.ts)

| Method | Path                    | Auth                | Purpose                                      | Source                                |
| ------ | ----------------------- | ------------------- | -------------------------------------------- | ------------------------------------- |
| GET    | /audit.js               | None, local fixture | Browser audit bundle                         | apps/web/fixtures/redesign-server.mjs |
| GET    | /audit                  | None, local fixture | Render saved audit snapshot                  | apps/web/fixtures/redesign-server.mjs |
| GET    | /fixture.css            | None, local fixture | Fixture CSS bundle                           | apps/web/fixtures/redesign-server.mjs |
| GET    | /fixture.js             | None, local fixture | Fixture component bundle                     | apps/web/fixtures/redesign-server.mjs |
| Any    | All other fixture paths | None, local fixture | Component fixture shell using website styles | apps/web/fixtures/redesign-server.mjs |

These are development-only Bun.serve pathname branches, not mounted production API routes.

Validation uses shared Zod modules for bodies, query strings, and UUID params. `validate` chooses query for GET/DELETE and body otherwise; schemas coerce pagination and numbers and enforce business input bounds. Domains exported are common, geocoding, address, auth, customer, technician, service-category, service-request, bid, contract, payment, rating, verification, conversation, message, dispute, notification, admin, and report. Payment schemas alone do not imply a payment API. (packages/validations/src/index.ts, apps/http/src/middlewares/validate.ts)

Normal responses use `{ success: true, data, meta? }`; centralized errors use `{ success: false, error: { message, code?, details? } }`. Validation failures instead use `{ success: false, message, errors }`, with flattened form/field errors. Prisma conflict/not-found/FK codes are mapped centrally; some controllers also translate service `Error.message` strings. (apps/http/src/utils/response.ts, apps/http/src/utils/error-handler.ts, apps/http/src/utils/errors/prisma.ts, apps/http/src/middlewares/validate.ts, apps/http/src/controllers/bid.controller.ts)

Pagination is not uniform: common page/limit defaults are 1/20 with max 100; service-request lists return `data,total,page,limit`, admin/dispute/report lists use `items` structures, nearby results are arrays, bid list does not implement its validated page/limit, notifications use cursor/limit with max 50 and `nextCursor`, and messages support history cursors. (packages/validations/src/schema/common.ts, packages/validations/src/schema/notification.ts, apps/http/src/services/service-request.service.ts, apps/http/src/services/admin.service.ts, apps/http/src/services/dispute.service.ts, apps/http/src/services/report.service.ts, apps/http/src/services/bid.service.ts, apps/http/src/services/notification.service.ts, apps/http/src/services/conversation.service.ts)

Global middleware includes 16 KB JSON/urlencoded limits, cookie parsing, Passport initialization, CORS from an allowlist, Helmet with selected policies disabled, logging, Sentry when configured, not-found handling, and centralized errors. Uploads use local temporary files, 10 MB per file, and field-specific count limits. Conversation actions have a Redis limiter with a 150 ms timeout and fail-open behavior. (apps/http/src/app.ts, apps/http/src/middlewares/upload.ts, apps/http/src/middlewares/conversation-action-rate-limit.ts)

## 9. Authentication and authorization

1. Email registration validates customer/technician role, name/email/password, acceptance of current terms, and adult confirmation; hashes the password with bcrypt cost 10; records consent timestamps; and queues email verification. Public registration cannot select ADMIN. (packages/validations/src/schema/auth.ts, apps/http/src/services/auth.service.ts)
2. Login checks the password and issues access and refresh JWTs with configured expiries. Access claims include user ID, email, and role. Refresh JWT strings are persisted in `RefreshToken` and rotated by deleting the used token and issuing another. (apps/http/src/services/auth.service.ts, apps/http/src/utils/token.ts)
3. Browsers receive an HttpOnly refresh cookie with SameSite Strict; secure behavior is derived from the frontend URL. Mobile requests identify themselves with `X-Client-Platform` and receive refresh tokens in JSON for SecureStore. (apps/http/src/controllers/auth.controller.ts, apps/mobile/src/api/client.ts, apps/mobile/src/lib/session.ts)
4. HTTP authentication reads the access cookie before a bearer header, verifies the JWT, then checks a Redis-cached safe user or database record. Inactive accounts are rejected here. Cache entries live for 300 seconds; admin account-status changes invalidate them. Role middleware checks the current user role. (apps/http/src/middlewares/authenticate.ts, apps/http/src/services/cache/user-cache.service.ts, apps/http/src/services/admin.service.ts)
5. Logout deletes the submitted refresh token. Password change/reset does not revoke all other refresh sessions. Login and refresh do not themselves require verified email or ACTIVE status; protected middleware supplies the status gate later. (apps/http/src/services/auth.service.ts)

```mermaid
sequenceDiagram
  participant Client as Web or mobile
  participant API as HTTP API
  participant DB as PostgreSQL
  participant Cache as Redis user cache
  Client->>API: POST auth/login with credentials
  API->>DB: Find user and verify password hash
  API->>DB: Store refresh JWT with expiry
  API-->>Client: User and access JWT, cookie or mobile refresh JWT
  Client->>API: Protected request with access token
  API->>API: Verify signature and expiry
  API->>Cache: Read safe user
  alt Cache miss
    API->>DB: Read account and status
    API->>Cache: Cache safe user
  end
  API->>API: Check ACTIVE status, role and ownership
  API-->>Client: Resource or structured error
  Client->>API: POST auth/refresh
  API->>DB: Verify persisted token and rotate it
  API-->>Client: New access and refresh credentials
```

Verification/reset links use random tokens, SHA-256 hashes in `VerificationToken`, and one-time consumption. Email verification expires after 24 hours and password reset after 30 minutes. OAuth exchange codes expire after two minutes; signed OAuth state lasts ten minutes. Google, Facebook, and Apple Passport integrations are conditional on credentials. The GITHUB enum has no corresponding implemented strategy. Social identities link through provider/account IDs and may link an existing email account. (apps/http/src/services/auth.service.ts, apps/http/src/libs/passport.ts, packages/db/prisma/schema.prisma)

Native Apple sign-in obtains a server nonce, verifies Apple's JWKS signature, issuer, audience, nonce and email claims, and issues Handigo tokens. Nonce records expire after ten minutes. (apps/http/src/services/auth.service.ts, apps/mobile/src/components/auth/social-auth-buttons.tsx)

Web stores session data in localStorage and a JavaScript-readable access cookie. Axios serializes refresh retries after 401. The Next proxy checks selected route prefixes; its access-cookie fast path checks presence, while role guards call auth/me and API remains authoritative. Chat routes are outside the proxy matcher. Mobile stores credentials in SecureStore, performs a single-flight refresh, and updates socket authentication. Customer/technician guards load profiles and route missing profiles to onboarding; there is no mobile admin area. (apps/web/src/lib/session.ts, apps/web/src/lib/api.ts, apps/web/src/proxy.ts, apps/web/src/components/auth/role-route-guard.tsx, apps/mobile/src/lib/session.ts, apps/mobile/src/api/client.ts, apps/mobile/src/components/auth/role-session-guard.tsx)

Socket.IO handshake accepts an auth token or bearer header, verifies it with the access secret, loads the ACTIVE account, and joins its user room. Conversation join operations separately check membership. Socket authentication has isolated tests. (apps/ws/src/socket/index.ts, apps/ws/src/socket/index.test.ts)

Professional identity verification is independent of email verification: documents are uploaded, status becomes PENDING, an admin approves or rejects with a reason, and review metadata is stored. It is document review rather than an external CNIC verification API. (apps/http/src/services/technician-profile.service.ts, apps/http/src/services/admin.service.ts, packages/db/prisma/schema.prisma)

## 10. Core business flows

### Job posting and local discovery

1. Customer onboarding creates `CustomerProfile`; an address can supply location details. (apps/http/src/services/customer-profile.service.ts, apps/http/src/services/address.service.ts)
2. POST service-requests validates category, title, description, budget, urgency, bid deadline and location. Service inserts a PENDING request, writes geography through SQL, then enqueues `service-request.created`. These operations are not one transaction. (packages/validations/src/schema/service-request.ts, apps/http/src/services/service-request.service.ts, packages/jobs/src/client.ts)
3. Worker matches available, approved technicians by category, geography and individual radius and generates notifications. WS independently performs matching for live request events. (apps/worker/src/domain.ts, apps/ws/src/events/service-request.ts)
4. Technician nearby feed uses category/location filtering and a default 25 km search radius. The feed and bid mutation do not both enforce the approved-verification rule used by notification matching. Customers can edit/delete their own pending requests; deletion removes the record. (apps/http/src/services/service-request.service.ts, apps/http/src/services/bid.service.ts)

### Offer submission, comparison and acceptance

1. Technician submits one bid per request/technician pair, with Decimal amount, optional message, and expiry. It must target an open request before its deadline and match the technician's category. API expiry defaults to 24 hours with allowed 1 to 72 hours, overriding the database's ten-minute default. Pending, unexpired offers can be edited or withdrawn. (apps/http/src/services/bid.service.ts, packages/validations/src/schema/bid.ts, packages/db/prisma/schema.prisma)
2. Customer job detail fetches bids and allows comparison and sorting in the UI. Acceptance is a server operation, not a UI-only status change. (apps/web/src/app/(main)/c/requests/[id]/page.tsx, apps/web/src/components, apps/http/src/services/bid.service.ts)
3. Acceptance checks ownership, pending bid, expiry, request deadline and assignment. A transaction conditionally claims the PENDING request, marks the chosen bid ACCEPTED and other bids REJECTED, assigns the technician, sets IN_PROGRESS, creates an ACTIVE contract with agreed PKR amount, and creates a job conversation with both users. (apps/http/src/services/bid.service.ts)
4. Post-transaction domain events trigger notifications and socket updates. Failures after database commit do not reverse the accepted contract. (apps/http/src/services/bid.service.ts, apps/worker/src/domain.ts, apps/ws/src/events/bid.ts)

```mermaid
sequenceDiagram
  participant T as Technician
  participant API as HTTP API
  participant DB as PostgreSQL
  participant C as Customer
  participant Q as Worker and sockets
  T->>API: Submit offer for request
  API->>DB: Validate request and create PENDING bid
  API->>Q: Enqueue bid.created
  C->>API: Load request and bids
  API-->>C: Offer records
  C->>API: Accept bid
  API->>DB: Transaction claims request and accepts one bid
  API->>DB: Reject other bids, create contract and conversation
  API-->>C: Assigned job
  API->>Q: Publish acceptance and job changes
  Q-->>T: Live update and notification
```

### Job lifecycle and completion

```mermaid
stateDiagram-v2
  [*] --> PENDING: Customer posts
  PENDING --> IN_PROGRESS: Customer accepts valid bid
  IN_PROGRESS --> COMPLETED: Customer confirms completion
  COMPLETED --> [*]
  state Contract {
    [*] --> ACTIVE
    ACTIVE --> COMPLETION_REQUESTED: Assigned technician requests
    COMPLETION_REQUESTED --> ACTIVE: Customer rejects completion
    COMPLETION_REQUESTED --> CONTRACT_COMPLETED: Customer confirms
    CONTRACT_COMPLETED --> [*]
  }
```

The service-request enum also contains CANCELLED, but a service operation that transitions a request to it was **Not found in repo**. There is no schema ACCEPTED request status. Bid states are PENDING, ACCEPTED and REJECTED; expiry maintenance moves pending bids to REJECTED. (packages/db/prisma/schema.prisma, apps/http/src/services/service-request.service.ts, apps/http/src/services/bid.service.ts, apps/worker/src/maintenance.ts)

1. Contract GET may backfill a missing legacy contract from an accepted job. (apps/http/src/services/contract.service.ts)
2. Only the assigned technician requests completion on an in-progress job; contract becomes COMPLETION_REQUESTED and timestamps are recorded. Repeated requests for already requested/completed contracts are handled idempotently. (apps/http/src/services/contract.service.ts)
3. Customer confirms: contract and request become COMPLETED with end/completion dates. Customer rejects: contract returns to ACTIVE, request stays IN_PROGRESS. Domain events notify the other participant. (apps/http/src/services/contract.service.ts, apps/worker/src/domain.ts)

### Rating and review rules

Only the customer owning a completed request may rate its assigned technician. Both request and contract completion are checked. Stars are integer 1 to 5; optional feedback is bounded to 2,000 characters. Unique serviceRequestId permits one rating per job; no rating-edit/delete endpoint exists. A direct `RATING_NEW` notification job notifies the technician; this is not a typed domain event. (packages/validations/src/schema/rating.ts, apps/http/src/services/rating.service.ts, packages/db/prisma/schema.prisma, apps/http/src/routes/rating.routes.ts, apps/worker/src/notification.ts)

### Professional onboarding and verification

1. Profile creation/update captures bio, experience, categories, service radius, availability, optional phone/address and location. Shared validation enforces at least one category and numeric bounds. (packages/validations/src/schema/technician.ts, apps/http/src/services/technician-profile.service.ts)
2. Document upload accepts up to ten files. Worker uploads local files to Cloudinary. Verification is created/upserted as PENDING; resubmission resets review status, and onboarding state is updated. (apps/http/src/routes/technician-profile.routes.ts, apps/http/src/services/technician-profile.service.ts, apps/worker/src/index.ts)
3. Admin uses the verification queue or legacy technician review endpoint to approve/reject with required rejection reason. Reviewer and review timestamps are recorded; direct notification/email jobs communicate the outcome. (apps/http/src/services/admin.service.ts, apps/http/src/services/technician-profile.service.ts, apps/worker/src/notification.ts, apps/worker/src/email.ts)

### Messaging and image attachments

1. A job conversation is created when an offer is accepted. Direct conversations use a sorted user-pair key; participant and ACTIVE-account checks protect access. Legacy profile IDs can be resolved to user IDs. (apps/http/src/services/conversation.service.ts, apps/http/src/services/profile-resolver.ts)
2. Sending messages accepts text and up to five attachments, stores Cloudinary metadata, and publishes message events. Membership protects API reads and attachment lookup. (apps/http/src/routes/conversation.routes.ts, apps/http/src/services/conversation.service.ts, apps/http/src/middlewares/upload.ts)
3. Clients join conversation rooms, receive delivery/read and typing/presence updates, and manage unread, pin and clear state. Clearing sets the participant's cutoff rather than deleting the conversation globally. (apps/ws/src/socket/index.ts, apps/ws/src/events/conversation.ts, apps/http/src/services/conversation.service.ts)

### Notifications, queues and maintenance

Five queues are `handigo-domain-events`, `handigo-emails`, `handigo-notifications`, `handigo-files`, and `handigo-maintenance`. Default retries are five with exponential one-second backoff; file jobs use three. Completed jobs are retained for an hour up to 5,000 records, failures for seven days up to 10,000. Worker concurrency is domain 20, email 5, notifications 25, files 4, maintenance 1. (packages/jobs/src/index.ts, packages/jobs/src/client.ts, apps/worker/src/index.ts)

1. Domain queue turns business events into typed Redis events and notification/email jobs. First new bid is immediate; additional bid notifications can be batched for twenty seconds. (apps/worker/src/domain.ts)
2. Notification worker upserts by deduplication key and publishes saved notifications. Preferences gate push delivery rather than persistence. Expo sends include app badges; badge count combines non-message notifications with conversation unreads. (apps/worker/src/notification.ts, apps/worker/src/push.ts, apps/http/src/services/notification.service.ts)
3. Push receipts are checked after fifteen minutes in chunks up to 100; invalid-device tokens are deactivated. Web shows in-app notifications; native clients register Expo tokens, permission state, channels and deep links. (apps/worker/src/push.ts, apps/mobile/src/lib/notifications, apps/web/src/components)
4. Maintenance expires bids every minute, cleans expired tokens hourly, processes scheduled account deletions hourly, and cleans temporary uploads every six hours when older than 24 hours. Deletion batches are bounded; remote Cloudinary asset deletion is not implemented by this maintenance path. (apps/worker/src/maintenance.ts)

All typed domain event names and payload sources are enumerated here:

| Event                    | Payload type               | Source                             |
| ------------------------ | -------------------------- | ---------------------------------- |
| service-request.created  | ServiceRequestCreatedEvent | packages/events/src/event-types.ts |
| service-request.updated  | ServiceRequestChangedEvent | packages/events/src/event-types.ts |
| service-request.deleted  | ServiceRequestChangedEvent | packages/events/src/event-types.ts |
| bid.created              | BidCreatedEvent            | packages/events/src/event-types.ts |
| bid.updated              | BidUpdatedEvent            | packages/events/src/event-types.ts |
| bid.accepted             | BidAcceptedEvent           | packages/events/src/event-types.ts |
| bid.rejected             | BidRejectedEvent           | packages/events/src/event-types.ts |
| bid.deleted              | BidDeletedEvent            | packages/events/src/event-types.ts |
| message.created          | MessageCreatedEvent        | packages/events/src/event-types.ts |
| message.status           | MessageStatusEvent         | packages/events/src/event-types.ts |
| conversation.updated     | ConversationUpdatedEvent   | packages/events/src/event-types.ts |
| job.completion-requested | JobStatusEvent             | packages/events/src/event-types.ts |
| job.completion-rejected  | JobStatusEvent             | packages/events/src/event-types.ts |
| job.completed            | JobStatusEvent             | packages/events/src/event-types.ts |
| notification.created     | NotificationCreatedEvent   | packages/events/src/event-types.ts |

Socket client protocol also includes conversation join/leave, typing/stopTyping, and presence checks; room membership is authorized by the socket server. (apps/ws/src/socket/index.ts)

### Disputes, reports and admin moderation

1. An assigned job participant opens one dispute per request for active/completed work; completed-job disputes have a seven-day window. Opener may cancel only an OPEN dispute. (apps/http/src/services/dispute.service.ts, packages/db/prisma/schema.prisma)
2. Admin moves OPEN to UNDER_REVIEW and resolves open/reviewed disputes to RESOLVED, REJECTED or CANCELLED with resolution text. Direct notification jobs reach participants/admins. (apps/http/src/services/admin.service.ts, apps/http/src/services/dispute.service.ts)
3. Reports target USER, MESSAGE, RATING, SERVICE_REQUEST or TECHNICIAN_PROFILE. Service-level checks limit visibility and disallow self-reporting; reports about participant job issues direct users toward disputes. Admin report review updates status and resolution without automatically deleting content or suspending users. (apps/http/src/services/report.service.ts)
4. Admin account-status changes support ACTIVE, SUSPENDED and DEACTIVATED, invalidate user cache, and block changes to self or other ADMIN accounts. Dashboard aggregates marketplace metrics. Categories are administered through their own routes. (apps/http/src/services/admin.service.ts, apps/http/src/routes/service-category.routes.ts)

### Email delivery

Five queued template types cover email-verification, password-reset, password-changed, technician-approved and technician-rejected. The worker builds escaped HTML/text, uses a shared email theme, and sends through Resend. PDF generation or receipt templates: **Not found in repo**. (packages/jobs/src/index.ts, apps/worker/src/email.ts, apps/worker/src/email-theme.ts, apps/worker/src/email.test.ts)

### Account deletion

Authenticated request records a 30-day scheduled deletion and revokes refresh tokens. Cancellation updates its status. Maintenance later anonymizes account identifiers and removes selected authentication/profile-related data, preserving job history; it is not a complete remote-asset/geography erasure workflow. (apps/http/src/services/account-deletion.service.ts, apps/worker/src/maintenance.ts)

## 11. Frontend overview

### Web

All 40 page files are listed here. Parenthesized route groups do not appear in URLs; dynamic segments are shown as `:id`. Layout and boundary files are listed separately. (apps/web/src/app)

| Area            | Route/screen                                | Source                                                                      |
| --------------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| Auth/onboarding | /accounts/forgot-password                   | apps/web/src/app/(auth)/accounts/forgot-password/page.tsx                   |
| Auth/onboarding | /accounts/login                             | apps/web/src/app/(auth)/accounts/login/page.tsx                             |
| Auth/onboarding | /accounts/oauth/callback                    | apps/web/src/app/(auth)/accounts/oauth/callback/page.tsx                    |
| Auth/onboarding | /accounts/register                          | apps/web/src/app/(auth)/accounts/register/page.tsx                          |
| Auth/onboarding | /accounts/reset-password                    | apps/web/src/app/(auth)/accounts/reset-password/page.tsx                    |
| Auth/onboarding | /accounts/update                            | apps/web/src/app/(auth)/accounts/update/page.tsx                            |
| Auth/onboarding | /accounts/verify-email                      | apps/web/src/app/(auth)/accounts/verify-email/page.tsx                      |
| Auth/onboarding | /onboarding                                 | apps/web/src/app/(auth)/onboarding/page.tsx                                 |
| Admin           | /a/disputes/:id                             | apps/web/src/app/(main)/a/disputes/[id]/page.tsx                            |
| Admin           | /a/disputes                                 | apps/web/src/app/(main)/a/disputes/page.tsx                                 |
| Admin           | /a                                          | apps/web/src/app/(main)/a/page.tsx                                          |
| Admin           | /a/users/:id                                | apps/web/src/app/(main)/a/users/[id]/page.tsx                               |
| Admin           | /a/users                                    | apps/web/src/app/(main)/a/users/page.tsx                                    |
| Admin           | /a/verifications                            | apps/web/src/app/(main)/a/verifications/page.tsx                            |
| Customer        | /c/feed                                     | apps/web/src/app/(main)/c/feed/page.tsx                                     |
| Customer        | /c/professionals                            | apps/web/src/app/(main)/c/professionals/page.tsx                            |
| Customer        | /c/profile                                  | apps/web/src/app/(main)/c/profile/page.tsx                                  |
| Customer        | /c/requests/:id                             | apps/web/src/app/(main)/c/requests/[id]/page.tsx                            |
| Customer        | /c/requests                                 | apps/web/src/app/(main)/c/requests/page.tsx                                 |
| Chat            | /chats/m/:id                                | apps/web/src/app/(main)/chats/m/[id]/page.tsx                               |
| Chat            | /chats                                      | apps/web/src/app/(main)/chats/page.tsx                                      |
| Technician      | /t/dashboard                                | apps/web/src/app/(main)/t/dashboard/page.tsx                                |
| Technician      | /t/profile                                  | apps/web/src/app/(main)/t/profile/page.tsx                                  |
| Technician      | /t/service-requests/:id                     | apps/web/src/app/(main)/t/service-requests/[id]/page.tsx                    |
| Technician      | /t/service-requests                         | apps/web/src/app/(main)/t/service-requests/page.tsx                         |
| Technician      | /about                                      | apps/web/src/app/(site)/about/page.tsx                                      |
| Technician      | /blog/essential-home-maintenance-checklist  | apps/web/src/app/(site)/blog/essential-home-maintenance-checklist/page.mdx  |
| Public          | /blog/how-to-hire-a-trusted-technician      | apps/web/src/app/(site)/blog/how-to-hire-a-trusted-technician/page.mdx      |
| Public          | /blog                                       | apps/web/src/app/(site)/blog/page.tsx                                       |
| Technician      | /blog/prepare-your-home-for-a-service-visit | apps/web/src/app/(site)/blog/prepare-your-home-for-a-service-visit/page.mdx |
| Public          | /business-details                           | apps/web/src/app/(site)/business-details/page.tsx                           |
| Technician      | /contact                                    | apps/web/src/app/(site)/contact/page.tsx                                    |
| Public          | /cookie-policy                              | apps/web/src/app/(site)/cookie-policy/page.tsx                              |
| Public          | /help                                       | apps/web/src/app/(site)/help/page.tsx                                       |
| Public          | /                                           | apps/web/src/app/(site)/page.tsx                                            |
| Public          | /privacy                                    | apps/web/src/app/(site)/privacy/page.tsx                                    |
| Public          | /privacy/third-parties                      | apps/web/src/app/(site)/privacy/third-parties/page.tsx                      |
| Public          | /refund-policy                              | apps/web/src/app/(site)/refund-policy/page.tsx                              |
| Public          | /safety                                     | apps/web/src/app/(site)/safety/page.tsx                                     |
| Public          | /terms                                      | apps/web/src/app/(site)/terms/page.tsx                                      |

Root layout loads optimized Bricolage Grotesque, Inter and Noto Nastaliq Urdu fonts, query/session/theme providers and toast UI. Public pages share the site shell; customer, technician and admin layouts provide role navigation, desktop sidebar/mobile navigation and route guards; chat has a conversation layout. MDX posts supply article layouts. (apps/web/src/app/layout.tsx, apps/web/src/lib/fonts.ts, apps/web/src/app/(site)/layout.tsx, apps/web/src/app/(main), apps/web/src/components)

| Layout or boundary | Source                                                                        |
| ------------------ | ----------------------------------------------------------------------------- |
| layout             | apps/web/src/app/(main)/a/layout.tsx                                          |
| layout             | apps/web/src/app/(main)/c/layout.tsx                                          |
| layout             | apps/web/src/app/(main)/c/professionals/layout.tsx                            |
| layout             | apps/web/src/app/(main)/chats/layout.tsx                                      |
| layout             | apps/web/src/app/(main)/t/layout.tsx                                          |
| layout             | apps/web/src/app/(site)/blog/essential-home-maintenance-checklist/layout.tsx  |
| layout             | apps/web/src/app/(site)/blog/how-to-hire-a-trusted-technician/layout.tsx      |
| layout             | apps/web/src/app/(site)/blog/prepare-your-home-for-a-service-visit/layout.tsx |
| layout             | apps/web/src/app/(site)/layout.tsx                                            |
| global-error       | apps/web/src/app/global-error.tsx                                             |
| layout             | apps/web/src/app/layout.tsx                                                   |
| not-found          | apps/web/src/app/not-found.tsx                                                |
| robots             | apps/web/src/app/robots.ts                                                    |
| sitemap            | apps/web/src/app/sitemap.ts                                                   |

Local shared UI provides buttons, forms, dialogs, selects, badges, tables, navigation, skeletons, errors, and image/conversation presentation. React Aria implements interactive primitives, Lucide supplies icons, Sonner handles toasts. Colors and typography live in CSS tokens and the master design document rather than a shared workspace. Dark mode uses theme data and persisted preference. (apps/web/src/components/ui, apps/web/src/app/globals.css, apps/web/src/components, design-system/MASTER.md)

Data helpers use Axios and feature-specific queries/mutations. TanStack Query defaults disable retries, use two-minute stale time and five-minute garbage collection, disable refetch on focus, and enable reconnect refetch. The provider does not persist query cache despite persistence dependencies in the manifest. Auth and profile forms use TanStack Form plus Zod; other feature forms also use local React state. (apps/web/src/lib/api.ts, apps/web/src/lib/query.ts, apps/web/src/mutations, apps/web/src/components/auth, apps/web/package.json)

Metadata endpoints provide robots and sitemap. Error boundaries are root `global-error.tsx` and `not-found.tsx`; data components also supply loading/empty/error states. The sitemap's route list is manually maintained. Dedicated public services/detail, standalone earnings/payment, and admin CMS page routes are **Not found in repo**. (apps/web/src/app, apps/web/src/app/sitemap.ts)

### Mobile

These are all 33 screen files. Expo route-group-qualified names are retained because customer and technician groups contain overlapping screen names. Group names are navigation organization, not REST paths. (apps/mobile/src/app)

| Area            | Route/screen                     | Source                                                  |
| --------------- | -------------------------------- | ------------------------------------------------------- |
| Auth/onboarding | /(auth)/account-home             | apps/mobile/src/app/(auth)/account-home.tsx             |
| Auth/onboarding | /(auth)/forgot-password          | apps/mobile/src/app/(auth)/forgot-password.tsx          |
| Auth/onboarding | /(auth)/get-started              | apps/mobile/src/app/(auth)/get-started.tsx              |
| Auth/onboarding | /(auth)/onboarding               | apps/mobile/src/app/(auth)/onboarding.tsx               |
| Auth/onboarding | /(auth)/reset-password           | apps/mobile/src/app/(auth)/reset-password.tsx           |
| Auth/onboarding | /(auth)/sign-in                  | apps/mobile/src/app/(auth)/sign-in.tsx                  |
| Auth/onboarding | /(auth)/verify-email             | apps/mobile/src/app/(auth)/verify-email.tsx             |
| Customer        | /(customer)/(tabs)/index         | apps/mobile/src/app/(customer)/(tabs)/index.tsx         |
| Customer        | /(customer)/(tabs)/messages      | apps/mobile/src/app/(customer)/(tabs)/messages.tsx      |
| Customer        | /(customer)/(tabs)/professionals | apps/mobile/src/app/(customer)/(tabs)/professionals.tsx |
| Customer        | /(customer)/(tabs)/profile       | apps/mobile/src/app/(customer)/(tabs)/profile.tsx       |
| Customer        | /(customer)/(tabs)/requests      | apps/mobile/src/app/(customer)/(tabs)/requests.tsx      |
| Customer        | /(customer)/messages/:id         | apps/mobile/src/app/(customer)/messages/[id].tsx        |
| Customer        | /(customer)/notifications        | apps/mobile/src/app/(customer)/notifications.tsx        |
| Customer        | /(customer)/professionals/:id    | apps/mobile/src/app/(customer)/professionals/[id].tsx   |
| Customer        | /(customer)/profile/addresses    | apps/mobile/src/app/(customer)/profile/addresses.tsx    |
| Customer        | /(customer)/profile/edit         | apps/mobile/src/app/(customer)/profile/edit.tsx         |
| Customer        | /(customer)/profile/legal        | apps/mobile/src/app/(customer)/profile/legal.tsx        |
| Customer        | /(customer)/profile/support      | apps/mobile/src/app/(customer)/profile/support.tsx      |
| Customer        | /(customer)/requests/:id         | apps/mobile/src/app/(customer)/requests/[id].tsx        |
| Technician      | /(technician)/(tabs)/index       | apps/mobile/src/app/(technician)/(tabs)/index.tsx       |
| Technician      | /(technician)/(tabs)/jobs        | apps/mobile/src/app/(technician)/(tabs)/jobs.tsx        |
| Technician      | /(technician)/(tabs)/messages    | apps/mobile/src/app/(technician)/(tabs)/messages.tsx    |
| Technician      | /(technician)/(tabs)/profile     | apps/mobile/src/app/(technician)/(tabs)/profile.tsx     |
| Technician      | /(technician)/messages/:id       | apps/mobile/src/app/(technician)/messages/[id].tsx      |
| Technician      | /(technician)/notifications      | apps/mobile/src/app/(technician)/notifications.tsx      |
| Technician      | /(technician)/profile/addresses  | apps/mobile/src/app/(technician)/profile/addresses.tsx  |
| Technician      | /(technician)/profile/edit       | apps/mobile/src/app/(technician)/profile/edit.tsx       |
| Technician      | /(technician)/profile/history    | apps/mobile/src/app/(technician)/profile/history.tsx    |
| Technician      | /(technician)/profile/legal      | apps/mobile/src/app/(technician)/profile/legal.tsx      |
| Technician      | /(technician)/profile/support    | apps/mobile/src/app/(technician)/profile/support.tsx    |
| Technician      | /(technician)/requests/:id       | apps/mobile/src/app/(technician)/requests/[id].tsx      |
| Public          | /                                | apps/mobile/src/app/index.tsx                           |

Root layout wraps SafeArea, gesture handling, query, font/splash and toast providers, notification registration and deep-link handling. Customer tabs are home, requests, professionals, messages and profile; technician tabs are home, jobs, messages and profile. Role group layouts guard session/profile state. (apps/mobile/src/app/_layout.tsx, apps/mobile/src/app/(customer)/_layout.tsx, apps/mobile/src/app/(customer)/(tabs)/_layout.tsx, apps/mobile/src/app/(technician)/_layout.tsx, apps/mobile/src/app/(technician)/(tabs)/_layout.tsx)

Mobile has its own UI/theme library and reusable request detail, profile form, conversation and notification screens. It loads Geist, Geist Mono, Noto Sans and Playfair Display fonts, so typography differs from the web master. Queries use a 30-second stale time. Axios has a fifteen-second timeout, mobile headers and refresh handling; forms primarily use local state and server validation. (apps/mobile/src/theme, apps/mobile/src/components/ui, apps/mobile/src/app/_layout.tsx, apps/mobile/src/api/query-provider.tsx, apps/mobile/src/api/client.ts, apps/mobile/src/components/profile/profile-form-screen.tsx)

Native integrations include location, image/document selection, notifications, SecureStore, browser-based OAuth and Apple sign-in. App configuration defines identity/scheme/platform settings, plugins and EAS profiles. Mobile admin UI and a reusable internal UI package: **Not found in repo**. (apps/mobile/app.config.js, apps/mobile/eas.json, apps/mobile/package.json)

## 12. Shared packages

| Package                   | Public API and implementation                                                                                                                                                                                           | Consumers                                                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@handigo/db`             | `prisma` singleton plus generated Prisma exports/types; schema, CLI generation/migration and admin script                                                                                                               | HTTP, WS, worker; validations peer dependency. (packages/db/src/index.ts, packages/db/package.json)                                              |
| `@handigo/events`         | `EventBus`, typed event names and payload interfaces; Redis publish/subscribe abstraction                                                                                                                               | HTTP, WS, worker, jobs manifest dependency. (packages/events/src/index.ts, packages/events/src/event-bus.ts, packages/events/src/event-types.ts) |
| `@handigo/jobs`           | Queue constants, job contracts/types from main export; `/client` exports `enqueueDomainEvent`, `enqueueEmail`, `enqueueNotification`, `enqueueFileUpload`, and `closeJobClient`; file upload waits for queue completion | HTTP and worker. (packages/jobs/src/index.ts, packages/jobs/src/client.ts, packages/jobs/package.json)                                           |
| `logger`                  | `appLogger` Winston console logger and `httpLogger` Morgan middleware; HTTP app currently uses its own response-finish logging                                                                                          | HTTP, WS; worker devDependency despite runtime imports. (packages/logger/index.ts, apps/worker/package.json)                                     |
| `validations`             | Zod schema/type barrel covering nineteen modules; no build step, raw TypeScript entry                                                                                                                                   | HTTP; DB admin CLI imports common validation relatively. (packages/validations/src/index.ts, packages/db/scripts/create-admin.ts)                |
| `@repo/eslint-config`     | `/base`, `/next-js`, `/react-internal` exported JS presets                                                                                                                                                              | Declared consumers: Not found in repo. (packages/eslint-config/package.json)                                                                     |
| `@repo/typescript-config` | `base.json`, `nextjs.json`, `react-library.json` configuration files                                                                                                                                                    | Declared consumers: Not found in repo. (packages/typescript-config/package.json)                                                                 |

## 13. Environment variables

Names below come from checked-in examples, static `process.env`/`Bun.env` reads, required-env helpers, mobile config and Compose/Docker definitions. Required means necessary for that code path, not necessarily every application startup. Conditional integrations can be left unconfigured only when their feature is unused. Example values and local `.env` values are intentionally omitted. A missing-example flag identifies a consumer with no matching declaration in its `.env.example`. (apps/http/.env.example, apps/ws/.env.example, apps/worker/.env.example, apps/web/.env.example, apps/mobile/.env.example, packages/db/.env.example, docker-compose.yml)

| Name                                       | Used by                                                                                                 | Required or optional                    | Purpose and reference                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ACCESS_TOKEN_EXPIRY`                      | apps/http                                                                                               | Required                                | Access JWT duration (apps/http/src/services/auth.service.ts)                                                                                                                                                                                                 |
| `ACCESS_TOKEN_SECRET`                      | apps/http, apps/ws                                                                                      | Required                                | Access JWT signing and HTTP/socket verification; match between servers (apps/http/src/middlewares/authenticate.ts; apps/http/src/services/auth.service.ts; apps/ws/src/socket/index.test.ts)                                                                 |
| `API_PREFIX`                               | apps/http                                                                                               | Optional                                | HTTP route and OAuth callback prefix; missing from example: apps/http (apps/http/src/controllers/auth.controller.ts; apps/http/src/libs/passport.ts; apps/http/src/routes/index.ts)                                                                          |
| `APPLE_CLIENT_ID`                          | apps/http                                                                                               | Conditional                             | Apple web OAuth client and fallback audience (apps/http/src/libs/passport.ts)                                                                                                                                                                                |
| `APPLE_IOS_CLIENT_ID`                      | apps/http                                                                                               | Conditional                             | Native Apple identity-token audience (apps/http/src/services/auth.service.ts)                                                                                                                                                                                |
| `APPLE_KEY_ID`                             | apps/http                                                                                               | Conditional                             | Apple signing key identifier (apps/http/src/libs/passport.ts)                                                                                                                                                                                                |
| `APPLE_PRIVATE_KEY`                        | apps/http                                                                                               | Conditional                             | Raw Apple private-key alternative to base64 key; missing from example: apps/http (apps/http/src/libs/passport.ts)                                                                                                                                            |
| `APPLE_PRIVATE_KEY_BASE64`                 | apps/http                                                                                               | Conditional                             | Encoded Apple OAuth signing key (apps/http/src/libs/passport.ts)                                                                                                                                                                                             |
| `APPLE_TEAM_ID`                            | apps/http                                                                                               | Conditional                             | Apple OAuth team identifier (apps/http/src/libs/passport.ts)                                                                                                                                                                                                 |
| `APP_URL`                                  | apps/http                                                                                               | Conditional                             | API public origin for provider callbacks (apps/http/src/libs/passport.ts)                                                                                                                                                                                    |
| `BASE_URL`                                 | apps/mobile                                                                                             | Required or alias                       | Mobile HTTP API origin via app-config extras (apps/mobile/app.config.js)                                                                                                                                                                                     |
| `CI`                                       | apps/web                                                                                                | Optional                                | Build environment signal controlling Sentry plugin verbosity; missing from example: apps/web (apps/web/next.config.ts)                                                                                                                                       |
| `CLOUDINARY_API_KEY`                       | apps/http, apps/worker                                                                                  | Required by worker                      | Upload API key; HTTP example also declares it but upload runs in worker (apps/worker/src/index.ts)                                                                                                                                                           |
| `CLOUDINARY_API_SECRET`                    | apps/http, apps/worker                                                                                  | Required by worker                      | Upload signature secret (apps/worker/src/index.ts)                                                                                                                                                                                                           |
| `CLOUDINARY_CLOUD_NAME`                    | apps/http, apps/worker                                                                                  | Required by worker                      | Cloudinary upload account (apps/worker/src/index.ts)                                                                                                                                                                                                         |
| `CORS_ORIGIN`                              | apps/http, apps/ws                                                                                      | Required HTTP, optional WS              | Allowed frontend origins (apps/http/src/app.ts; apps/ws/src/index.ts)                                                                                                                                                                                        |
| `DATABASE_URL`                             | apps/http, apps/worker, apps/ws, packages/db                                                            | Required                                | Runtime PostgreSQL connection through DB package; CLI fallback connection; missing from example: apps/http, apps/ws (packages/db/prisma.config.ts; packages/db/src/index.ts)                                                                                 |
| `DIRECT_URL`                               | deployment/tooling, packages/db                                                                         | Required for migrations                 | Session-mode pooler migration connection (docker-compose.yml; packages/db/prisma.config.ts)                                                                                                                                                                  |
| `EXPO_ACCESS_TOKEN`                        | apps/worker, deployment/tooling                                                                         | Conditional push, required Compose      | Expo push authorization token; missing from example: apps/worker (docker-compose.yml; apps/worker/src/push.ts)                                                                                                                                               |
| `EXPO_PUBLIC_API_URL`                      | apps/mobile                                                                                             | Optional alias                          | Mobile API origin fallback alias; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                              |
| `EXPO_PUBLIC_BASE_URL`                     | apps/mobile                                                                                             | Optional alias                          | Mobile API origin fallback alias; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                              |
| `EXPO_PUBLIC_SOCKET_URL`                   | apps/mobile                                                                                             | Optional alias                          | Mobile socket origin fallback alias; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                           |
| `EXPO_PUBLIC_WEB_URL`                      | apps/mobile                                                                                             | Optional alias                          | Mobile linked website origin fallback alias; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                   |
| `EXPO_PUBLIC_WS_URL`                       | apps/mobile                                                                                             | Optional alias                          | Mobile socket origin fallback alias; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                           |
| `FACEBOOK_APP_ID`                          | apps/http                                                                                               | Conditional                             | Facebook OAuth client identifier (apps/http/src/libs/passport.ts)                                                                                                                                                                                            |
| `FACEBOOK_APP_SECRET`                      | apps/http                                                                                               | Conditional                             | Facebook OAuth client secret (apps/http/src/libs/passport.ts)                                                                                                                                                                                                |
| `FACEBOOK_GRAPH_API_VERSION`               | apps/http                                                                                               | Optional                                | Facebook Graph API version selection (apps/http/src/libs/passport.ts)                                                                                                                                                                                        |
| `FIXTURE_APP_URL`                          | apps/web                                                                                                | Optional tooling                        | Website origin supplying CSS/fonts to development component fixture; missing from example: apps/web (apps/web/fixtures/redesign-server.mjs)                                                                                                                  |
| `FIXTURE_PORT`                             | apps/web                                                                                                | Optional tooling                        | Development component fixture listener; missing from example: apps/web (apps/web/fixtures/redesign-server.mjs)                                                                                                                                               |
| `FROM_EMAIL`                               | apps/worker                                                                                             | Required for email                      | Resend sender identity (apps/worker/src/email.ts)                                                                                                                                                                                                            |
| `FRONTEND_URL`                             | apps/http                                                                                               | Required for relevant auth flows        | Email/OAuth redirect origin and refresh-cookie secure policy (apps/http/src/controllers/auth.controller.ts; apps/http/src/services/auth.service.ts)                                                                                                          |
| `GOOGLE_CLIENT_ID`                         | apps/http                                                                                               | Conditional                             | Google OAuth client identifier (apps/http/src/libs/passport.ts)                                                                                                                                                                                              |
| `GOOGLE_CLIENT_SECRET`                     | apps/http                                                                                               | Conditional                             | Google OAuth client secret (apps/http/src/libs/passport.ts)                                                                                                                                                                                                  |
| `GOOGLE_GEOCODING_API_KEY`                 | apps/http                                                                                               | Required for reverse geocoding          | Google Maps reverse-geocoding authorization (apps/http/src/services/geocoding.service.ts)                                                                                                                                                                    |
| `GOOGLE_SERVICES_FILE`                     | apps/mobile                                                                                             | Optional native configuration           | Firebase Google-services file path (apps/mobile/app.config.js)                                                                                                                                                                                               |
| `GOOGLE_SERVICES_JSON`                     | apps/mobile                                                                                             | Optional alias                          | Alternative Google-services file path; missing from example: apps/mobile (apps/mobile/app.config.js)                                                                                                                                                         |
| `HANDIGO_ANDROID_PACKAGE`                  | apps/mobile                                                                                             | Optional                                | Native Android application identity (apps/mobile/app.config.js)                                                                                                                                                                                              |
| `HANDIGO_ANDROID_VERSION_CODE`             | apps/mobile                                                                                             | Optional                                | Android build version override (apps/mobile/app.config.js)                                                                                                                                                                                                   |
| `HANDIGO_APP_NAME`                         | apps/mobile                                                                                             | Optional                                | Expo display name override (apps/mobile/app.config.js)                                                                                                                                                                                                       |
| `HANDIGO_APP_SCHEME`                       | apps/mobile                                                                                             | Optional                                | Native deep-link scheme override (apps/mobile/app.config.js)                                                                                                                                                                                                 |
| `HANDIGO_APP_SLUG`                         | apps/mobile                                                                                             | Optional                                | Expo slug override (apps/mobile/app.config.js)                                                                                                                                                                                                               |
| `HANDIGO_APP_VERSION`                      | apps/mobile                                                                                             | Optional                                | App semantic version override (apps/mobile/app.config.js)                                                                                                                                                                                                    |
| `HANDIGO_IOS_BUILD_NUMBER`                 | apps/mobile                                                                                             | Optional                                | iOS build version override (apps/mobile/app.config.js)                                                                                                                                                                                                       |
| `HANDIGO_IOS_BUNDLE_ID`                    | apps/mobile                                                                                             | Optional                                | Native iOS application identity (apps/mobile/app.config.js)                                                                                                                                                                                                  |
| `INTERNAL_API_URL`                         | apps/web                                                                                                | Optional                                | Server-side Next proxy API origin, supplied by Compose; missing from example: apps/web (apps/web/src/proxy.ts)                                                                                                                                               |
| `MOBILE_APP_SCHEME`                        | apps/http                                                                                               | Optional                                | OAuth redirect scheme for native app (apps/http/src/controllers/auth.controller.ts)                                                                                                                                                                          |
| `NEXT_PUBLIC_API_URL`                      | apps/web                                                                                                | Optional                                | Next proxy fallback API origin; does not replace required browser BASE variable (apps/web/src/proxy.ts)                                                                                                                                                      |
| `NEXT_PUBLIC_BASE_URL`                     | apps/web, deployment/tooling                                                                            | Required web/build                      | Browser Axios API origin and OAuth start origin (docker-compose.yml; apps/web/Dockerfile; apps/web/src/proxy.ts)                                                                                                                                             |
| `NEXT_PUBLIC_BUSINESS_LEGAL_NAME`          | apps/web                                                                                                | Optional                                | Legal business information displayed on public page (apps/web/src/app/(site)/business-details/page.tsx)                                                                                                                                                      |
| `NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS`  | apps/web                                                                                                | Optional                                | Registered business address displayed on public page (apps/web/src/app/(site)/business-details/page.tsx)                                                                                                                                                     |
| `NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER` | apps/web                                                                                                | Optional                                | Business registration identifier displayed on public page (apps/web/src/app/(site)/business-details/page.tsx)                                                                                                                                                |
| `NEXT_PUBLIC_SENTRY_DSN`                   | apps/web                                                                                                | Optional                                | Browser Sentry destination (apps/web/src/instrumentation-client.ts)                                                                                                                                                                                          |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`    | apps/web                                                                                                | Optional                                | Browser tracing sampling (apps/web/src/instrumentation-client.ts)                                                                                                                                                                                            |
| `NEXT_PUBLIC_SITE_URL`                     | apps/web                                                                                                | Optional                                | Canonical origin for sitemap and robots; missing from example: apps/web (apps/web/src/app/robots.ts; apps/web/src/app/sitemap.ts)                                                                                                                            |
| `NEXT_PUBLIC_WS_URL`                       | apps/web, deployment/tooling                                                                            | Optional source, required Compose build | Browser socket origin; source has local fallback (docker-compose.yml; apps/web/Dockerfile; apps/web/src/components/providers/socket-provider.tsx)                                                                                                            |
| `NEXT_RUNTIME`                             | apps/web                                                                                                | Framework-provided                      | Selects node/edge Sentry instrumentation; missing from example: apps/web (apps/web/src/instrumentation.ts)                                                                                                                                                   |
| `NEXT_TELEMETRY_DISABLED`                  | apps/web                                                                                                | Container-set                           | Disables Next telemetry in image; missing from example: apps/web (apps/web/Dockerfile)                                                                                                                                                                       |
| `NODE_ENV`                                 | apps/http, apps/web, apps/worker, apps/ws, packages/logger                                              | Optional/runtime-set                    | Production logging, Sentry enablement and feature behavior; missing from example: apps/http, apps/web, apps/worker, apps/ws, packages/logger (apps/http/Dockerfile; apps/http/src/controllers/notification.controller.ts; apps/http/src/libs/instruments.ts) |
| `PORT`                                     | apps/http, apps/ws                                                                                      | Optional                                | HTTP or WS listening port (apps/http/src/index.ts; apps/ws/src/index.ts)                                                                                                                                                                                     |
| `REDIS_URL`                                | apps/http, apps/worker, apps/ws, deployment/tooling, packages/events (passed by callers), packages/jobs | Required                                | Redis queues, pub/sub, cache and conversation limiter; missing from example: packages/jobs (docker-compose.yml; apps/http/src/libs/redis.ts; apps/worker/src/connection.ts)                                                                                  |
| `REFRESH_TOKEN_EXPIRY`                     | apps/http                                                                                               | Required                                | Refresh JWT duration (apps/http/src/services/auth.service.ts)                                                                                                                                                                                                |
| `REFRESH_TOKEN_SECRET`                     | apps/http                                                                                               | Required                                | Refresh JWT signing and verification (apps/http/src/services/auth.service.ts)                                                                                                                                                                                |
| `RESEND_API_KEY`                           | apps/worker                                                                                             | Required for email                      | Resend API authorization (apps/worker/src/email.ts)                                                                                                                                                                                                          |
| `SENTRY_DSN`                               | apps/http, apps/web                                                                                     | Optional                                | HTTP/web server/edge Sentry destination (apps/http/src/libs/instruments.ts; apps/web/next.config.ts; apps/web/sentry.edge.config.ts)                                                                                                                         |
| `SENTRY_TRACES_SAMPLE_RATE`                | apps/http, apps/web                                                                                     | Optional                                | HTTP/web server/edge tracing sampling (apps/http/src/libs/instruments.ts; apps/web/sentry.edge.config.ts; apps/web/sentry.server.config.ts)                                                                                                                  |
| `SESSION_SECRET`                           | apps/http                                                                                               | Conditional OAuth                       | Signs OAuth state (apps/http/src/services/auth.service.ts)                                                                                                                                                                                                   |
| `SOCKET_URL`                               | apps/mobile                                                                                             | Required or alias                       | Mobile socket origin via app-config extras (apps/mobile/app.config.js)                                                                                                                                                                                       |
| `UPLOAD_TMP_DIR`                           | apps/worker                                                                                             | Optional worker                         | Directory cleaned by upload maintenance; HTTP uploader chooses its own cwd path (apps/worker/src/index.ts)                                                                                                                                                   |
| `WEB_URL`                                  | apps/mobile                                                                                             | Optional                                | Mobile external website origin (apps/mobile/app.config.js)                                                                                                                                                                                                   |

Use matching JWT signing secrets between HTTP and WS. Every server process must resolve the same database and Redis deployment. Public web variables are embedded at build time. Mobile supports Expo-public aliases and app-config extras; changing native app identity/plugin settings can require a new native build. The root `.env.docker` is ignored, and a checked-in `.env.docker.example` was **Not found in repo**. (apps/http/src/utils/token.ts, apps/ws/src/socket/index.ts, packages/db/src/index.ts, apps/mobile/src/api/config.ts, apps/mobile/app.config.js, apps/web/Dockerfile, .gitignore)

## 14. Local development setup

Prerequisites: Node satisfying root engines, Bun matching the pinned package manager, PostgreSQL with PostGIS available and a real role/database, Redis, and optionally Docker Compose. Mobile native development additionally needs the corresponding platform toolchain; exact toolchain versions are **Not found in repo**. No PostgreSQL service is supplied by Compose. (package.json, packages/db/prisma/schema.prisma, docker-compose.yml, apps/mobile/package.json)

Run from the repository root unless a `--cwd` is specified:

```sh
bun install --frozen-lockfile
```

Copy workspace examples to local `.env` files and fill names from section 13. Configure database URLs and matching access-token secrets, Redis, frontend/API origins, and integration credentials for features being exercised. Do not copy credentials into this document. HTTP/WS/worker load dotenv locally; DB additionally resolves its package-level env file. (apps/http/src/index.ts, apps/ws/src/index.ts, apps/worker/src/index.ts, packages/db/src/index.ts)

```sh
bun run --cwd packages/db generate
bun run --cwd packages/db migrate
bun run --cwd packages/db scripts/seed.ts
bun run --cwd packages/db create-admin
bun run dev
```

`generate` is Prisma generation; `migrate` invokes `bunx prisma migrate dev` and changes the database. The seed command deliberately invokes the existing implementation instead of the broken package `seed` entry. Admin CLI requires a TTY, asks for first/last name, email, password and confirmation, rejects duplicate email, and creates ACTIVE ADMIN with email verified and onboarding complete. Password entry is hidden; it uses bcrypt cost 10 and rejects passwords over 72 UTF-8 bytes. It does not promote an existing user or send verification email. (packages/db/package.json, packages/db/scripts/seed.ts, packages/db/scripts/create-admin.ts)

The initial migration creates PostGIS. The database role must have permission to enable the extension, or an operator must install it first. Migration connections use `DIRECT_URL` exclusively. The checked-in development migrate script is not a production-deployment command. (packages/db/prisma/migrations, packages/db/prisma.config.ts, docker-compose.yml)

Single-app commands, each confirmed against its manifest:

| App    | Development command               | Build or test command                                                                                                                   |
| ------ | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP   | `bun run --cwd apps/http dev`     | `bun run --cwd apps/http build`; `bun run --cwd apps/http typecheck`                                                                    |
| WS     | `bun run --cwd apps/ws dev`       | `bun run --cwd apps/ws build`; `bun run --cwd apps/ws typecheck`                                                                        |
| Worker | `bun run --cwd apps/worker dev`   | `bun run --cwd apps/worker build`; `bun run --cwd apps/worker test`                                                                     |
| Web    | `bun run --cwd apps/web dev`      | `bun run --cwd apps/web build`; `bun run --cwd apps/web lint`                                                                           |
| Mobile | `bun run --cwd apps/mobile start` | `bun run --cwd apps/mobile android`; `bun run --cwd apps/mobile ios`; `bun run --cwd apps/mobile web`; `bun run --cwd apps/mobile lint` |

Commands above reference `apps/http/package.json`, `apps/ws/package.json`, `apps/worker/package.json`, `apps/web/package.json`, and `apps/mobile/package.json`. Root dev needs Redis/database available and worker Cloudinary startup credentials. It does not launch mobile or provision external infrastructure. (turbo.json, apps/worker/src/env.ts, apps/worker/src/index.ts)

Docker alternative, after manually creating `.env.docker`:

```sh
bun run docker:config
bun run docker:up
bun run docker:down
```

These invoke Compose with `--env-file .env.docker`; `docker:config` renders resolved configuration and can disclose environment values, so do not publish its output. Compose requires direct DB URL, Expo token, and web build origins through interpolation. (package.json, docker-compose.yml)

Troubleshooting grounded in implementation:

- `role does not exist` or database-access errors: check the database role/permissions and which URL each process resolves; code does not provision PostgreSQL roles. (packages/db/src/index.ts, packages/db/prisma.config.ts)
- Socket authentication failures: compare HTTP/WS secrets, token expiry, ACTIVE account state and client handshake token. (apps/ws/src/socket/index.ts, apps/web/src/lib/session.ts, apps/mobile/src/api/socket.ts)
- Worker upload failures: start worker with Cloudinary credentials and access to HTTP's temporary upload files. Compose supplies a shared volume; separate local working directories do not inherently share relative paths. (apps/http/src/middlewares/upload.ts, packages/jobs/src/client.ts, apps/worker/src/index.ts, docker-compose.yml)
- PostGIS SQL errors: check extension availability and location columns from migrations. (packages/db/prisma/migrations, apps/http/src/services/service-request.service.ts)
- Bun watch warns about imports outside an app directory: dependencies are imported from shared workspace source; restart that app after shared-package edits if its watcher does not observe them. (apps/worker/package.json, packages/db/package.json, packages/events/package.json)
- Missing generated Prisma imports: run DB `generate`; HTTP's prehooks do this, WS and worker do not have equivalent generation prehooks. (packages/db/package.json, apps/http/package.json, apps/ws/package.json, apps/worker/package.json)

## 15. Testing, linting, and CI

Executable isolated tests are worker email tests and WS authentication tests. `apps/tests/http/auth.test.ts` is empty and its manifest has no test script, despite Jest being declared. Broad business-flow, migration, UI and end-to-end suites are **Not found in repo**. Existing redesign audit JSON/screenshots are historical artifacts rather than automated CI. (apps/worker/src/email.test.ts, apps/ws/src/socket/index.test.ts, apps/tests/http/auth.test.ts, apps/tests/package.json, docs/redesign)

```sh
bun test apps/worker/src/email.test.ts apps/ws/src/socket/index.test.ts
node scripts/redesign-eslint.cjs
node node_modules/typescript/bin/tsc --noEmit --incremental false -p apps/web/tsconfig.json
```

The first command runs both existing suites. The second is exactly the web lint script's launcher from root. The third demonstrates read-only direct compiler validation; substitute another existing workspace tsconfig for its `-p` argument. `--incremental false` avoids build-info writes. Root `format` rewrites files and is not a read-only check. (apps/worker/package.json, apps/web/package.json, package.json)

Verification performed for this documentation task:

| Check                                                                                  | Result                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bun tests, two files above                                                             | 8 passed, 0 failed, 19 assertions                                                                                                                                                                                                                                                                                                                                  |
| Direct no-emit compiler: HTTP, WS, worker, web, DB, events, logger, validations, tests | Passed                                                                                                                                                                                                                                                                                                                                                             |
| Direct no-emit compiler: mobile                                                        | Failed: TS2551, `StyleSheet.absoluteFillObject` unavailable in action-sheet at checked line 185. (apps/mobile/src/components/ui/action-sheet.tsx)                                                                                                                                                                                                                  |
| Web lint launcher                                                                      | Failed: React hooks set-state-in-effect rule in admin navigation at checked line 78; unused-variable warnings in admin overview, customer request detail and request list. (apps/web/src/components/admin/admin-navigation.tsx, apps/web/src/app/(main)/a/page.tsx, apps/web/src/app/(main)/c/requests/[id]/page.tsx, apps/web/src/app/(main)/c/requests/page.tsx) |
| Install, build, formatting, Prisma generation/migrate/seed, Compose and Expo commands  | Not executed: they write files besides overview.md, change data, disclose configuration, or start infrastructure. Script targets were inspected instead.                                                                                                                                                                                                           |

No files were repaired to make these checks pass because this task permits changing only `overview.md`. Checks describe this working-tree snapshot; concurrent edits can change their outcome.

CI workflows under `.github/workflows`, other pipeline configuration, test coverage gates and trigger-specific CI behavior: **Not found in repo**. Shared ESLint presets exist but web uses its own flat configuration/custom launcher and mobile uses Expo configuration. Prettier has a root rewrite script but no separate checked-in configuration was found. (packages/eslint-config, apps/web/eslint.config.mjs, apps/mobile/eslint.config.js, package.json)

## 16. Build and deployment

| App    | Build and runtime                                                                                | Deployment evidence                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP   | Bun build helper bundles `src/index.ts` to dist; start script runs source, container runs bundle | Pruned workspace Docker build with frozen install and Prisma generation. (apps/http/build.ts, apps/http/package.json, apps/http/Dockerfile)                                                             |
| WS     | Bun bundles `src/index.ts` for Bun; start script runs source, container runs bundle              | Pruned workspace Docker build and Prisma generation. (apps/ws/package.json, apps/ws/Dockerfile)                                                                                                         |
| Worker | Bun bundles `src/index.ts` for Bun; start script runs source, container runs bundle              | Pruned workspace Docker build; shutdown grace period 30 seconds. (apps/worker/package.json, apps/worker/Dockerfile, docker-compose.yml)                                                                 |
| Web    | `next build`, `next start`; standalone Next output with MDX and React Compiler                   | Multi-stage Docker image runs standalone server through Bun. Public API/socket configuration supplied at build time. (apps/web/package.json, apps/web/next.config.ts, apps/web/Dockerfile)              |
| Mobile | Expo start/web and native run commands; EAS build profiles                                       | Development client/internal APK, preview APK, production auto-increment with Android app bundle. No root mobile build task. (apps/mobile/package.json, apps/mobile/eas.json, apps/mobile/app.config.js) |

Compose services are Redis, one-shot migrate, HTTP, WS, worker, web and Nginx. Redis uses append-only persistence; HTTP and worker share temporary upload storage. API services wait for Redis health and successful migrations. Nginx publishes port 80 and proxies web, API and upgraded sockets. PostgreSQL, production TLS termination, secrets provisioning, backups, rollback automation and a specific hosting provider are **Not found in repo**. (docker-compose.yml, nginx/default.conf)

Production migrations run `bunx prisma migrate deploy --schema prisma/schema.prisma` inside the DB package directory using the HTTP image and a direct database URL. Local migrate uses `migrate dev` instead. Containers set production mode, altering logs and disabling notification test creation. (docker-compose.yml, packages/db/package.json, packages/logger/index.ts, apps/http/src/controllers/notification.controller.ts)

Next config contains an API rewrite to a localhost HTTP origin; server proxy separately supports `INTERNAL_API_URL`. Those serve different paths and must be reviewed when deploying containers behind Nginx. Sentry is optional and configured in HTTP instrumentation and web client/server/edge files. (apps/web/next.config.ts, apps/web/src/proxy.ts, apps/web/sentry.server.config.ts, apps/web/sentry.edge.config.ts, apps/web/src/instrumentation-client.ts, apps/http/src/libs/instruments.ts)

Mobile EAS pins Bun/Node and uses remote app-version management. Checked-in profiles use HTTP origins, and native configuration permits cleartext traffic. A production HTTPS/environment hardening step is not configured here. Android native sources exist; iOS build support is declared through Expo config and scripts. (apps/mobile/eas.json, apps/mobile/app.config.js, apps/mobile/android, apps/mobile/package.json)

## 17. Conventions

- HTTP separates `routes`, `controllers`, `services`, `middlewares`, `libs` and `utils`; route validation/role gates precede controllers, business logic resides in services, and shared schemas reside in validations. Empty message modules are exceptions. (apps/http/src, packages/validations/src)
- Server modules use domain-qualified kebab-case filenames, Prisma models/enums use PascalCase, and JSON fields use camelCase. Profile IDs and user IDs are distinct despite some legacy normalization. (packages/db/prisma/schema.prisma, apps/http/src/services/profile-resolver.ts)
- Web uses App Router groups `(site)`, `(auth)`, `(main)` and `@/*` aliases; mobile uses Expo Router groups and its own aliases. Server apps import internal workspaces by package name. Exact compiler mappings are workspace-specific. (apps/web/tsconfig.json, apps/mobile/tsconfig.json, apps/http/tsconfig.json)
- Web feature API/query helpers are local rather than shared with mobile; mobile has a separate `src/api` implementation. This creates intentional duplication of client contracts. (apps/web/src/mutations, apps/mobile/src/api)
- Application errors are mixed structured `AppError` and ordinary errors translated by controllers; responses generally use shared success/error wrappers. (apps/http/src/utils/error-handler.ts, apps/http/src/utils/response.ts, apps/http/src/controllers)
- Winston emits colored debug-oriented development output and production JSON at info level. HTTP logging runs when the response finishes; Morgan remains a declared dependency. Sentry is conditional. (packages/logger/index.ts, apps/http/src/libs/instruments.ts)
- Generated Prisma files are generated outputs, not the schema source of truth. Bun hoists dependencies; validations relies on root Zod instead of declaring it directly. (packages/db/prisma/schema.prisma, bunfig.toml, packages/validations/package.json, package.json)
- Documented repository-wide commit naming and branch conventions: **Not found in repo**. Agent instructions contain Turbo guidance; web/mobile have additional local instructions. Root Prettier script targets TS, TSX and Markdown. (AGENTS.md, apps/web/AGENTS.md, apps/mobile/AGENTS.md, package.json)

## 18. Known gaps and risks

These are observed code/configuration facts or clearly identified consequences, not a dependency vulnerability audit. Verified outdated/vulnerable-package assessments require external advisories and were not performed.

| Finding                                     | Evidence and consequence                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current mobile compiler failure             | `StyleSheet.absoluteFillObject` is rejected by installed React Native types. Native typecheck is not a passing gate. (apps/mobile/src/components/ui/action-sheet.tsx)                                                                                                                                                                                                                                                                                                                  |
| Current web lint failure                    | Effect-driven state update violates hooks rule in admin navigation; three unused-variable warnings were also reported. (apps/web/src/components/admin/admin-navigation.tsx, apps/web/src/app/(main)/a/page.tsx, apps/web/src/app/(main)/c/requests/[id]/page.tsx, apps/web/src/app/(main)/c/requests/page.tsx)                                                                                                                                                                         |
| Incomplete root typecheck                   | Root runs `check-types`, only worker declares that name; HTTP/WS use `typecheck` and frontend manifests lack a typecheck script. (package.json, turbo.json, apps/*/package.json)                                                                                                                                                                                                                                                                                                       |
| Broken seed entry                           | DB seed script targets nonexistent `prisma/seed.ts`; implementation is `scripts/seed.ts`. (packages/db/package.json, packages/db/scripts/seed.ts)                                                                                                                                                                                                                                                                                                                                      |
| Broken utility entries                      | Root audit scripts target absent color/link checker files; mobile reset-project targets absent reset script. (package.json, apps/mobile/package.json, scripts, apps/mobile/scripts)                                                                                                                                                                                                                                                                                                    |
| Test and CI coverage gap                    | Two isolated suites exist; auth test is empty; CI and comprehensive marketplace/e2e/security tests are absent. (apps/worker/src/email.test.ts, apps/ws/src/socket/index.test.ts, apps/tests/http/auth.test.ts)                                                                                                                                                                                                                                                                         |
| CORS/native web mismatch                    | Allowed CORS headers contain only Content-Type and Authorization, while mobile Axios adds X-Client-Platform; Expo web cross-origin requests require that header to be permitted. Helmet also explicitly disables CSP, COEP and CORP. (apps/http/src/app.ts, apps/mobile/src/api/client.ts)                                                                                                                                                                                             |
| Sensitive logging                           | Validation middleware logs parsed request data, which can contain credentials. Web refresh code logs response data containing tokens. Remove/redact these before production logging. (apps/http/src/middlewares/validate.ts, apps/web/src/lib/api.ts)                                                                                                                                                                                                                                  |
| Token exposure surface                      | Refresh JWTs are stored as plaintext strings in DB; web access/session data is JavaScript-readable. Database compromise or XSS can expose active tokens. (packages/db/prisma/schema.prisma, apps/web/src/lib/session.ts)                                                                                                                                                                                                                                                               |
| Auth gate inconsistencies                   | Login/refresh do not reject inactive or unverified accounts themselves. Proxy fast path checks cookie presence. Password reset/change does not revoke other refresh sessions. Protected API checks status, but these behaviors need deliberate policy. (apps/http/src/services/auth.service.ts, apps/http/src/middlewares/authenticate.ts, apps/web/src/proxy.ts)                                                                                                                      |
| Verification enforcement mismatch           | Job notifications match approved technicians; nearby retrieval and bid creation lack the same approval requirement. (apps/worker/src/domain.ts, apps/ws/src/events/service-request.ts, apps/http/src/services/service-request.service.ts, apps/http/src/services/bid.service.ts)                                                                                                                                                                                                       |
| Upload/privacy gap                          | Multer enforces size/count but has no MIME allowlist. Verification/chat uploads use Cloudinary URLs without an implemented private-asset lifecycle. API membership checks do not make a public storage URL private. (apps/http/src/middlewares/upload.ts, apps/http/src/services/technician-profile.service.ts, apps/http/src/services/conversation.service.ts, apps/worker/src/index.ts)                                                                                              |
| Authentication rate limits absent           | Conversation limiter exists and fails open; dedicated login/reset/signup brute-force throttling was not found. (apps/http/src/middlewares/conversation-action-rate-limit.ts, apps/http/src/routes/auth.routes.ts)                                                                                                                                                                                                                                                                      |
| No transaction outbox                       | Database writes followed by queue enqueue can partially succeed; job creation, geography update and enqueue are separate operations. Retries/delivery do not provide atomic database-plus-queue commit. (apps/http/src/services/service-request.service.ts, apps/http/src/services/bid.service.ts, packages/jobs/src/client.ts)                                                                                                                                                        |
| Live horizontal scaling gap                 | Redis pub/sub transports events, but a Socket.IO multi-node room adapter and replayable live-event history were not found. User presence and room membership are process-local. (packages/events/src/event-bus.ts, apps/ws/src/socket/index.ts, apps/ws/package.json)                                                                                                                                                                                                                  |
| Duplicated matching logic                   | Worker and WS independently match technicians, with no ACTIVE-user condition in that match query and no GiST spatial index found. Divergence and growing query costs are possible. (apps/worker/src/domain.ts, apps/ws/src/events/service-request.ts, packages/db/prisma/migrations)                                                                                                                                                                                                   |
| Notification deduplication semantics        | Fixed dedup keys on repeated domain changes can coalesce future changes rather than create new records; rating push classification falls through generic preference handling. (apps/worker/src/domain.ts, apps/worker/src/notification.ts, apps/worker/src/push.ts)                                                                                                                                                                                                                    |
| Incomplete privacy erasure                  | Account deletion does not remove remote Cloudinary assets and retains location data/job records; retention policy needs explicit review. (apps/worker/src/maintenance.ts)                                                                                                                                                                                                                                                                                                              |
| State mismatch                              | Schema has CANCELLED with no service transition found; web client types/status presentation still include ACCEPTED despite absent request enum value. (packages/db/prisma/schema.prisma, apps/http/src/services/service-request.service.ts, apps/web/src/mutations)                                                                                                                                                                                                                    |
| Partial feature contracts                   | Payment schemas/preferences exist without payments. Dedicated job-photo persistence, technician earnings and CMS implementations were not found. (packages/validations/src/schema/payment.ts, packages/db/prisma/schema.prisma, apps/http/src/routes/index.ts)                                                                                                                                                                                                                         |
| Uneven validation and list contracts        | Technician search performs ad hoc numeric parsing rather than the same bounded geo schema; bid page/limit is validated but ignored. Report duplicate checks are application-level rather than a unique constraint. (apps/http/src/controllers/technician-profile.controller.ts, apps/http/src/services/bid.service.ts, apps/http/src/services/report.service.ts, packages/db/prisma/schema.prisma)                                                                                     |
| Partial document upload behavior            | Verification document upload can accept successful files even when some uploads fail, requiring explicit user feedback/retry semantics. (apps/http/src/controllers/technician-profile.controller.ts)                                                                                                                                                                                                                                                                                   |
| Cleartext deployment configuration          | Compose publishes HTTP only; EAS profiles use HTTP and native cleartext support is enabled. Production TLS termination is not described. (nginx/default.conf, docker-compose.yml, apps/mobile/eas.json, apps/mobile/app.config.js)                                                                                                                                                                                                                                                     |
| Proxy/upload deployment mismatch            | Next rewrite uses localhost inside its own container; Nginx has no explicit upload body-size increase despite 10 MB API file allowance. Shared upload volume is required across processes. (apps/web/next.config.ts, nginx/default.conf, apps/http/src/middlewares/upload.ts, docker-compose.yml)                                                                                                                                                                                      |
| Cache output omission                       | Turbo build declares Next output only, excluding backend dist outputs. Cache hits can skip backend builds without restoring bundles. No explicit environment hashing declarations were found. (turbo.json)                                                                                                                                                                                                                                                                             |
| Version/dependency inconsistency            | Bun installed differs from pinned version; TypeScript versions/peers differ across packages; worker imports logger as a devDependency and its module manifest entry names index.ts rather than src/index.ts; validations does not declare Zod directly. Hoisting masks some dependency boundaries. (package.json, apps/mobile/package.json, apps/worker/package.json, packages/validations/package.json, bunfig.toml)                                                                  |
| Dead/stale scaffolding                      | Message route/controller/service files are empty; shared lint/compiler configs have no declared consumers; root README describes absent docs/UI workspaces; mobile account-home includes scaffold behavior. (apps/http/src/routes/message.routes.ts, apps/http/src/controllers/message.controller.ts, apps/http/src/services/message.service.ts, packages/eslint-config/package.json, packages/typescript-config/package.json, README.md, apps/mobile/src/app/(auth)/account-home.tsx) |
| Backlog not implementation                  | Root TODO.md contains planned features, some already implemented elsewhere. An auth-mutation TODO retains a customer/technician account-type narrowing although admin sessions exist. No additional source FIXME/HACK inventory was found in the scanned non-generated source. (TODO.md, apps/web/src/mutations/auth.ts)                                                                                                                                                               |
| Documentation and build verification limits | Install/build/native/DB workflows were inspected but not executed in this task because only overview.md may change. Historical redesign audit artifacts are not proof of current behavior. (docs/redesign, package.json)                                                                                                                                                                                                                                                               |

## 19. Glossary

| Term                            | Meaning in this code                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service request / job           | Customer-posted category, description, location, budget and lifecycle record. (packages/db/prisma/schema.prisma: ServiceRequest)                                                      |
| Bid / offer                     | Technician's priced proposal for one request, with expiry and status. (packages/db/prisma/schema.prisma: Bid)                                                                         |
| Customer                        | User role with a CustomerProfile used as request owner. (packages/db/prisma/schema.prisma)                                                                                            |
| Technician / professional / pro | User role with TechnicianProfile, service categories, availability and service radius. (packages/db/prisma/schema.prisma, apps/web/src/app/(main)/t)                                  |
| Contract                        | Accepted job agreement and customer-confirmed completion state, separate from request state. (apps/http/src/services/contract.service.ts)                                             |
| Job-linked rating               | One customer rating attached to one completed job and its assigned technician. (apps/http/src/services/rating.service.ts)                                                             |
| Verification                    | Technician document-review record, distinct from email verification. (packages/db/prisma/schema.prisma: Verification)                                                                 |
| CNIC                            | Identity-document concept in product/UI copy; external CNIC verification service is not implemented. (apps/web/src/components, apps/http/src/services/technician-profile.service.ts)  |
| Dispute                         | Participant complaint about an assigned job, reviewed by admin. (apps/http/src/services/dispute.service.ts)                                                                           |
| Report                          | Moderation report against a polymorphic content/account target. (apps/http/src/services/report.service.ts)                                                                            |
| Conversation participant        | Per-user conversation membership, read, clear, pin and unread state. (packages/db/prisma/schema.prisma: ConversationParticipant)                                                      |
| Domain event                    | Typed business change processed through queue and Redis event bus. (packages/events/src/event-types.ts, apps/worker/src/domain.ts)                                                    |
| Dedup key                       | Notification uniqueness key used by worker upsert to prevent duplicates. (apps/worker/src/notification.ts)                                                                            |
| Service radius                  | Technician matching distance, with geography queries in meters. (apps/http/src/services/technician-profile.service.ts)                                                                |
| PKR                             | Currency shown for budgets, offers and agreed amounts; not an implemented payment provider. (apps/http/src/services/bid.service.ts, apps/web/src/app/(main)/c/requests/[id]/page.tsx) |

## How to keep this file current

Re-check root/workspace `package.json`, `bun.lock`, `turbo.json`, Dockerfiles/Compose/Nginx, Prisma schema/config/migrations/seed, HTTP route mounts/controllers/services/middleware, event/queue contracts, WS handlers, frontend route trees/layouts/API/session helpers, all `.env.example` files and env reads, mobile app/EAS configuration, test files and CI configuration. Regenerate the complete endpoint/model/enum/page/env inventories, rerun safe compiler/lint/tests, and replace stale findings when behavior changes. Treat TODO.md and historical audit documents as context, not proof of implementation.
