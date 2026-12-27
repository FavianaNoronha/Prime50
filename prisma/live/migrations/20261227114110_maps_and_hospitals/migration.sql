-- AlterEnum
ALTER TYPE "CompanionMatchPref" ADD VALUE 'BACKUP';

-- AlterTable
ALTER TABLE "CompanionProfile" ADD COLUMN     "baseLat" DOUBLE PRECISION,
ADD COLUMN     "baseLng" DOUBLE PRECISION,
ADD COLUMN     "policeExpiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ParentProfile" ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION,
ADD COLUMN     "pincode" TEXT,
ADD COLUMN     "pinnedAt" TIMESTAMP(3),
ADD COLUMN     "pinnedBy" TEXT;

-- AlterTable
ALTER TABLE "SosAlert" ADD COLUMN     "accuracy" DOUBLE PRECISION,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION,
ADD COLUMN     "locatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Hospital" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" "City" NOT NULL,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "sourceUrl" TEXT NOT NULL,
    "sourceSays" TEXT NOT NULL,
    "says24" BOOLEAN NOT NULL DEFAULT false,
    "listedPhone" TEXT,
    "erPhone" TEXT,
    "ambulancePhone" TEXT,
    "hasIcu" BOOLEAN,
    "hasCathLab" BOOLEAN,
    "confirmedAt" TIMESTAMP(3),
    "confirmedBy" TEXT,
    "spokeTo" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Hospital_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaWait" (
    "id" TEXT NOT NULL,
    "city" "City" NOT NULL,
    "pincode" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "toldAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AreaWait_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Hospital_name_key" ON "Hospital"("name");

-- CreateIndex
CREATE INDEX "Hospital_city_isActive_idx" ON "Hospital"("city", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "AreaWait_pincode_phone_key" ON "AreaWait"("pincode", "phone");

