-- Additive rollout. Old servers may continue writing token during stage one.
ALTER TABLE "RefreshToken" ADD COLUMN "tokenHash" TEXT;
ALTER TABLE "RefreshToken" ALTER COLUMN "token" DROP NOT NULL;
UPDATE "RefreshToken"
SET "tokenHash" = encode(sha256(convert_to("token", 'UTF8')), 'hex')
WHERE "tokenHash" IS NULL AND "token" IS NOT NULL;

-- Run outside a transaction. Existing PostgreSQL sha256 needs no extension.
CREATE UNIQUE INDEX CONCURRENTLY "RefreshToken_tokenHash_key"
ON "RefreshToken"("tokenHash");

-- Rollback intent: drop the new index and column after rolling back servers.
-- Restoring token NOT NULL requires checking for hash-only rows first.
-- ALTER TABLE takes a brief exclusive lock. Backfill updates existing rows.
