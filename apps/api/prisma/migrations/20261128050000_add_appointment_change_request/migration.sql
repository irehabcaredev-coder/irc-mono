-- A patient can ask the doctor to cancel or reschedule an appointment; the doctor decides
CREATE TYPE "ChangeRequestType" AS ENUM ('CANCEL', 'RESCHEDULE');
ALTER TABLE "Appointment" ADD COLUMN "changeRequestType" "ChangeRequestType";
ALTER TABLE "Appointment" ADD COLUMN "changeRequestedAt" TIMESTAMP(3);
ALTER TABLE "Appointment" ADD COLUMN "changeRequestNote" TEXT;
