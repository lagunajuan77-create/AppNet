-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "frequency" "Frequency",
ADD COLUMN     "repeatUntil" DATE;

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "seriesId" UUID;

-- CreateTable
CREATE TABLE "AppointmentSeries" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "frequency" "Frequency" NOT NULL,
    "startsOn" DATE NOT NULL,
    "time" CHAR(5) NOT NULL,
    "endsOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppointmentSeries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentSeries_requestId_key" ON "AppointmentSeries"("requestId");

-- CreateIndex
CREATE INDEX "AppointmentSeries_businessId_idx" ON "AppointmentSeries"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_seriesId_startsAt_key" ON "Appointment"("seriesId", "startsAt");

-- AddForeignKey
ALTER TABLE "AppointmentSeries" ADD CONSTRAINT "AppointmentSeries_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppointmentSeries" ADD CONSTRAINT "AppointmentSeries_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "BookingRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "AppointmentSeries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

