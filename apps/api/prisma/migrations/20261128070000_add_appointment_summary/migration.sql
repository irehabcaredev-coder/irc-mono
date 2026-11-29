-- What the doctor writes after a call: summary, prescription and medicines suggested (plain text)
ALTER TABLE "Appointment" ADD COLUMN "summary" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "prescription" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "medicines" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "summaryUpdatedAt" TIMESTAMP(3);
