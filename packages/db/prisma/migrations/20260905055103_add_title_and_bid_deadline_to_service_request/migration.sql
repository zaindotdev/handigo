/*
  Warnings:

  - Added the required column `bidDeadline` to the `ServiceRequest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `ServiceRequest` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "bidDeadline" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "title" TEXT NOT NULL;
