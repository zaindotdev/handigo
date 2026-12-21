-- Consolidate profile-owned Address rows and SavedAddress rows into one
-- user-owned Address table without losing existing data.
ALTER TABLE "Address"
  ADD COLUMN "userId" TEXT,
  ADD COLUMN "label" TEXT NOT NULL DEFAULT 'Home',
  ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Address" a
SET "userId" = COALESCE(
  (SELECT cp."userId" FROM "CustomerProfile" cp WHERE cp.id = a."customerProfileId"),
  (SELECT tp."userId" FROM "TechnicianProfile" tp WHERE tp.id = a."technicianProfileId")
);

-- Profile addresses are the canonical primary address for existing users.
DELETE FROM "Address" WHERE "userId" IS NULL;

-- Preserve every additional address created through /addresses.
INSERT INTO "Address" (
  id, "userId", label, "isPrimary", street, city, state, "zipCode", country,
  "createdAt", "updatedAt"
)
SELECT
  id, "userId", label, false, street, city, state, "zipCode", country,
  "createdAt", "updatedAt"
FROM "SavedAddress"
ON CONFLICT (id) DO NOTHING;

ALTER TABLE "Address" DROP CONSTRAINT IF EXISTS "Address_customerProfileId_fkey";
ALTER TABLE "Address" DROP CONSTRAINT IF EXISTS "Address_technicianProfileId_fkey";
DROP INDEX IF EXISTS "Address_customerProfileId_key";
DROP INDEX IF EXISTS "Address_technicianProfileId_key";
DROP INDEX IF EXISTS "Address_customerProfileId_idx";
DROP INDEX IF EXISTS "Address_technicianProfileId_idx";

ALTER TABLE "Address"
  DROP COLUMN "customerProfileId",
  DROP COLUMN "technicianProfileId",
  ALTER COLUMN "userId" SET NOT NULL,
  ALTER COLUMN "label" DROP DEFAULT,
  ALTER COLUMN "isPrimary" SET DEFAULT false;

ALTER TABLE "Address"
  ADD CONSTRAINT "Address_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"(id)
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Address_userId_isPrimary_idx" ON "Address"("userId", "isPrimary");
CREATE INDEX "Address_userId_createdAt_idx" ON "Address"("userId", "createdAt");
CREATE UNIQUE INDEX "Address_one_primary_per_user"
  ON "Address"("userId") WHERE "isPrimary" = true;

DROP TABLE "SavedAddress";
