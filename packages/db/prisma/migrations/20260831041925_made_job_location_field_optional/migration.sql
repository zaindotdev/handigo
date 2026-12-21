-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- AlterTable
ALTER TABLE "ServiceRequest" ALTER COLUMN "jobLocation" DROP NOT NULL;
