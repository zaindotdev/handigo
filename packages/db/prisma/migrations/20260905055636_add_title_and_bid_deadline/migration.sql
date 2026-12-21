-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');
