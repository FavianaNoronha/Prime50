-- AlterTable
ALTER TABLE "User" ADD COLUMN     "backupCodes" TEXT,
ADD COLUMN     "codeFails" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "codeLockedUntil" TIMESTAMP(3),
ADD COLUMN     "codeSeed" TEXT,
ADD COLUMN     "codeSetAt" TIMESTAMP(3),
ADD COLUMN     "codeStep" INTEGER NOT NULL DEFAULT 0;

