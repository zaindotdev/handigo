ALTER TABLE "Notification" ADD COLUMN "deduplicationKey" TEXT;

UPDATE "Notification"
SET "deduplicationKey" = 'legacy-' || id
WHERE "deduplicationKey" IS NULL;

ALTER TABLE "Notification" ALTER COLUMN "deduplicationKey" SET NOT NULL;

CREATE UNIQUE INDEX "Notification_deduplicationKey_key"
ON "Notification"("deduplicationKey");
