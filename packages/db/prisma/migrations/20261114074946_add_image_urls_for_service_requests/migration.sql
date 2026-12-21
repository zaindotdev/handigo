-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
