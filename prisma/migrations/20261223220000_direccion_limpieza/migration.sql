-- CreateEnum
CREATE TYPE "Country" AS ENUM ('ES', 'PT');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "country" "Country" NOT NULL DEFAULT 'ES';

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "city" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "street" TEXT,
ADD COLUMN     "unit" TEXT;
