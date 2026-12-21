-- Apply only after all old API instances have been replaced. Pause API writes
-- for this migration and deploy the hash-only build before resuming traffic.
UPDATE "RefreshToken"
SET "tokenHash" = encode(sha256(convert_to("token", 'UTF8')), 'hex')
WHERE "tokenHash" IS NULL AND "token" IS NOT NULL;
-- Invalid hashless rows cause validation to fail; no sessions are deleted.
ALTER TABLE "RefreshToken" ALTER COLUMN "tokenHash" SET NOT NULL;
ALTER TABLE "RefreshToken" DROP COLUMN "token";

-- Rollback intent: ADD COLUMN token TEXT and recreate its unique index
-- CONCURRENTLY, then deploy the compatibility build. Hash-only sessions survive
-- through hash lookups. Original plaintext cannot be recovered from SHA-256.
-- ALTER TABLE requires an exclusive lock; SET NOT NULL scans existing rows.
