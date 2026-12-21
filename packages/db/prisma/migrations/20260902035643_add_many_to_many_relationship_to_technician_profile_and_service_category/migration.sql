-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "expiresAt" SET DEFAULT (now() + interval '10 minutes');

-- CreateTable
CREATE TABLE "_ServiceCategoryToTechnicianProfile" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ServiceCategoryToTechnicianProfile_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ServiceCategoryToTechnicianProfile_B_index" ON "_ServiceCategoryToTechnicianProfile"("B");

-- AddForeignKey
ALTER TABLE "_ServiceCategoryToTechnicianProfile" ADD CONSTRAINT "_ServiceCategoryToTechnicianProfile_A_fkey" FOREIGN KEY ("A") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ServiceCategoryToTechnicianProfile" ADD CONSTRAINT "_ServiceCategoryToTechnicianProfile_B_fkey" FOREIGN KEY ("B") REFERENCES "TechnicianProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
