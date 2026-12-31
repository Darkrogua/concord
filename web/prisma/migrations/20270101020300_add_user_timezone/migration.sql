-- AlterTable
ALTER TABLE "User" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Europe/Saratov';

UPDATE "User" SET "timezone" = 'Europe/Saratov';
