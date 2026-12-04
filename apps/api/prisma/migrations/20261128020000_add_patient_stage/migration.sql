-- Which screens a patient sees depends on whether they have had an appointment
CREATE TYPE "PatientStage" AS ENUM ('NEW', 'ACTIVE');
ALTER TABLE "Patient" ADD COLUMN "stage" "PatientStage" NOT NULL DEFAULT 'NEW';
-- Patients who already have an appointment are ACTIVE
UPDATE "Patient" SET "stage" = 'ACTIVE' WHERE EXISTS (SELECT 1 FROM "Appointment" WHERE "Appointment"."patientId" = "Patient"."id");
