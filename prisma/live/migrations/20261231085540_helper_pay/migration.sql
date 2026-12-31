-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "overtimeMin" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "payInr" INTEGER,
ADD COLUMN     "payLevel" TEXT,
ADD COLUMN     "travelInr" INTEGER;

-- AlterTable
ALTER TABLE "CompanionProfile" ADD COLUMN     "guaranteedFrom" TEXT,
ADD COLUMN     "guaranteedTo" TEXT,
ADD COLUMN     "monthClosed" TEXT,
ADD COLUMN     "payLevel" TEXT NOT NULL DEFAULT 'STANDARD',
ADD COLUMN     "week" TEXT,
ADD COLUMN     "workType" TEXT NOT NULL DEFAULT 'FLEXIBLE';

-- AlterTable
ALTER TABLE "HelperLeave" ADD COLUMN     "sick" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "JobOffer" ADD COLUMN     "payInr" INTEGER,
ADD COLUMN     "payLevel" TEXT,
ADD COLUMN     "travelInr" INTEGER;

-- AlterTable
ALTER TABLE "Payout" ADD COLUMN     "advance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "advanceKey" TEXT,
ADD COLUMN     "gigFee" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'WORK',
ADD COLUMN     "settled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PayRule" (
    "id" TEXT NOT NULL,
    "json" TEXT NOT NULL,
    "madeBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayExtra" (
    "id" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayExtra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LevelChange" (
    "id" TEXT NOT NULL,
    "companionId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "byName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LevelChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PayExtra_key_key" ON "PayExtra"("key");

-- CreateIndex
CREATE INDEX "PayExtra_companionId_day_idx" ON "PayExtra"("companionId", "day");

-- CreateIndex
CREATE INDEX "LevelChange_companionId_createdAt_idx" ON "LevelChange"("companionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payout_advanceKey_key" ON "Payout"("advanceKey");

-- AddForeignKey
ALTER TABLE "PayExtra" ADD CONSTRAINT "PayExtra_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LevelChange" ADD CONSTRAINT "LevelChange_companionId_fkey" FOREIGN KEY ("companionId") REFERENCES "CompanionProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

