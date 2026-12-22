-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "accentColor" CHAR(7) NOT NULL DEFAULT '#d8f0b5',
ADD COLUMN     "logoKey" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "primaryColor" CHAR(7) NOT NULL DEFAULT '#214c3d';

