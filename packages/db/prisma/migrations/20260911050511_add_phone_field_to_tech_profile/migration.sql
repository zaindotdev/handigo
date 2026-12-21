-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- AlterTable
ALTER TABLE "TechnicianProfile" ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '';
