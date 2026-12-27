-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "doctorName" TEXT,
ADD COLUMN     "ride" TEXT,
ADD COLUMN     "vehicle" TEXT;

-- AlterTable
ALTER TABLE "ParentProfile" ADD COLUMN     "insurer" TEXT,
ADD COLUMN     "tpa" TEXT;

-- CreateTable
CREATE TABLE "MemberDoctor" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clinic" TEXT NOT NULL,
    "speciality" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemberDoctor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemberDoctor_parentId_idx" ON "MemberDoctor"("parentId");

-- AddForeignKey
ALTER TABLE "MemberDoctor" ADD CONSTRAINT "MemberDoctor_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

