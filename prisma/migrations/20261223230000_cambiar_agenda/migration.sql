-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('ACTIVE', 'CANCELLED');

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "cancelledAt" TIMESTAMPTZ(3),
ADD COLUMN     "status" "AppointmentStatus" NOT NULL DEFAULT 'ACTIVE';

-- Una visita cancelada no debe impedir que otra de su serie ocupe su hora.
-- DropIndex
DROP INDEX "Appointment_seriesId_startsAt_key";

-- CreateIndex
CREATE INDEX "Appointment_seriesId_startsAt_idx" ON "Appointment"("seriesId", "startsAt");
