-- Existing contracts remain valid while new contracts are tied to their
-- accepted bid and move through an explicit completion workflow.
CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'COMPLETION_REQUESTED', 'COMPLETED');

ALTER TABLE "Contract"
ADD COLUMN "acceptedBidId" TEXT,
ADD COLUMN "agreedAmount" DECIMAL(10,2),
ADD COLUMN "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "completionRequestedAt" TIMESTAMP(3),
ADD COLUMN "completedAt" TIMESTAMP(3),
ALTER COLUMN "startDate" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "endDate" DROP NOT NULL;

CREATE UNIQUE INDEX "Contract_acceptedBidId_key"
ON "Contract"("acceptedBidId");

ALTER TABLE "Contract"
ADD CONSTRAINT "Contract_acceptedBidId_fkey"
FOREIGN KEY ("acceptedBidId") REFERENCES "Bid"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "Contract" AS contract
SET
  "acceptedBidId" = bid.id,
  "agreedAmount" = bid.amount
FROM "Bid" AS bid
WHERE bid."serviceRequestId" = contract."serviceRequestId"
  AND bid."bidStatus" = 'ACCEPTED'
  AND contract."acceptedBidId" IS NULL;

UPDATE "Contract" AS contract
SET
  status = 'COMPLETED',
  "completedAt" = request."completedAt",
  "endDate" = request."completedAt"
FROM "ServiceRequest" AS request
WHERE request.id = contract."serviceRequestId"
  AND request.status = 'COMPLETED';
