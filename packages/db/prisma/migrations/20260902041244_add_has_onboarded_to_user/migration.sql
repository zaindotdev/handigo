-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "hadOnboarded" BOOLEAN NOT NULL DEFAULT false;
