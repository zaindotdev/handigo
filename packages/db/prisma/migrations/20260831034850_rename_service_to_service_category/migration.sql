/*
  Warnings:

  - You are about to drop the column `serviceId` on the `ServiceRequest` table. All the data in the column will be lost.
  - Added the required column `serviceCategoryId` to the `ServiceRequest` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ServiceRequest" DROP CONSTRAINT "ServiceRequest_serviceId_fkey";

-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- AlterTable
ALTER TABLE "ServiceRequest" DROP COLUMN "serviceId",
ADD COLUMN     "serviceCategoryId" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
