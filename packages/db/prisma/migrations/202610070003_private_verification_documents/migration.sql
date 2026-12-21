-- Existing documents remain in documentUrls for the provider migration tool.
ALTER TABLE "Verification" ADD COLUMN "documentPublicIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
-- Rollback intent: drop the new column only after moving private assets back to
-- an operator-approved access scheme. No existing rows are deleted or rewritten.
-- ALTER TABLE briefly takes an exclusive lock; the constant default is safe.
