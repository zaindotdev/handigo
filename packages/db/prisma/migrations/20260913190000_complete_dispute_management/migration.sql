CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED', 'CANCELLED');

ALTER TABLE "Dispute"
  ADD COLUMN "openedById" TEXT,
  ADD COLUMN "resolution" TEXT,
  ADD COLUMN "resolvedById" TEXT,
  ADD COLUMN "resolvedAt" TIMESTAMP(3);

UPDATE "Dispute"
SET "openedById" = (
  SELECT cp."userId"
  FROM "ServiceRequest" sr
  JOIN "CustomerProfile" cp ON cp.id = sr."customerId"
  WHERE sr.id = "Dispute"."serviceRequestId"
)
WHERE "openedById" IS NULL;

ALTER TABLE "Dispute"
  ALTER COLUMN "openedById" SET NOT NULL,
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "DisputeStatus"
    USING (CASE
      WHEN "status"::text = 'PENDING' THEN 'OPEN'
      WHEN "status"::text = 'IN_PROGRESS' THEN 'UNDER_REVIEW'
      WHEN "status"::text = 'COMPLETED' THEN 'RESOLVED'
      ELSE 'CANCELLED'
    END)::"DisputeStatus",
  ALTER COLUMN "status" SET DEFAULT 'OPEN';

ALTER TABLE "Dispute"
  ADD CONSTRAINT "Dispute_openedById_fkey"
    FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Dispute_resolvedById_fkey"
    FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Dispute_openedById_idx" ON "Dispute"("openedById");
CREATE INDEX "Dispute_resolvedById_idx" ON "Dispute"("resolvedById");
CREATE INDEX "Dispute_status_createdAt_idx" ON "Dispute"("status", "createdAt");
