-- Preserve all existing push tokens while adding device metadata.
ALTER TABLE "PushToken"
  ADD COLUMN "deviceId" TEXT,
  ADD COLUMN "appVersion" TEXT,
  ADD COLUMN "role" "Role",
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

UPDATE "PushToken" AS pt
SET
  "deviceId" = 'legacy-' || pt.id,
  "appVersion" = 'unknown',
  "role" = u.role,
  "isActive" = true
FROM "User" AS u
WHERE u.id = pt."userId";

ALTER TABLE "PushToken"
  ALTER COLUMN "deviceId" SET NOT NULL,
  ALTER COLUMN "appVersion" SET NOT NULL,
  ALTER COLUMN "role" SET NOT NULL;

CREATE INDEX "PushToken_userId_isActive_idx"
  ON "PushToken"("userId", "isActive");

-- Keep the existing notification message and read state.
ALTER TABLE "Notification" RENAME COLUMN "message" TO "body";

ALTER TABLE "Notification"
  ADD COLUMN "type" TEXT NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN "title" TEXT NOT NULL DEFAULT 'Handigo',
  ADD COLUMN "data" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "readAt" TIMESTAMP(3);

UPDATE "Notification"
SET "readAt" = COALESCE("updatedAt", "createdAt")
WHERE "isRead" = true;

DROP INDEX IF EXISTS "Notification_userId_idx";

ALTER TABLE "Notification" DROP COLUMN "isRead";

CREATE INDEX "Notification_userId_readAt_createdAt_idx"
  ON "Notification"("userId", "readAt", "createdAt");

CREATE TABLE "NotificationPreference" (
  "userId" TEXT NOT NULL,
  "jobs" BOOLEAN NOT NULL DEFAULT true,
  "bids" BOOLEAN NOT NULL DEFAULT true,
  "messages" BOOLEAN NOT NULL DEFAULT true,
  "payments" BOOLEAN NOT NULL DEFAULT true,
  "verification" BOOLEAN NOT NULL DEFAULT true,
  "marketing" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "NotificationPreference"
  ADD CONSTRAINT "NotificationPreference_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
