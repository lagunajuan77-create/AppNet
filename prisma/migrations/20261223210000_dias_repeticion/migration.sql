-- AlterEnum
ALTER TYPE "Frequency" ADD VALUE 'DAILY';

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "repeatDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- AlterTable
ALTER TABLE "AppointmentSeries" ADD COLUMN     "days" INTEGER[] DEFAULT ARRAY[]::INTEGER[];


-- Las recurrentes ya creadas se repetían según el día de su primera fecha.
UPDATE "BookingRequest"
SET "repeatDays" = ARRAY[EXTRACT(ISODOW FROM "preferredDate")::int]
WHERE "frequency" IN ('WEEKLY', 'BIWEEKLY');
UPDATE "BookingRequest"
SET "repeatDays" = ARRAY[EXTRACT(DAY FROM "preferredDate")::int]
WHERE "frequency" = 'MONTHLY';
UPDATE "AppointmentSeries"
SET "days" = ARRAY[EXTRACT(ISODOW FROM "startsOn")::int]
WHERE "frequency" IN ('WEEKLY', 'BIWEEKLY');
UPDATE "AppointmentSeries"
SET "days" = ARRAY[EXTRACT(DAY FROM "startsOn")::int]
WHERE "frequency" = 'MONTHLY';
