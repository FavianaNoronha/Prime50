-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "slotKey" TEXT;

-- AlterTable
ALTER TABLE "SosAlert" ADD COLUMN     "ackAt" TIMESTAMP(3),
ADD COLUMN     "ackBy" TEXT,
ADD COLUMN     "deskToldAt" TIMESTAMP(3),
ADD COLUMN     "nudges" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pressedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "remindedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Booking_slotKey_key" ON "Booking"("slotKey");

-- CreateIndex
CREATE INDEX "SosAlert_status_ackAt_idx" ON "SosAlert"("status", "ackAt");

