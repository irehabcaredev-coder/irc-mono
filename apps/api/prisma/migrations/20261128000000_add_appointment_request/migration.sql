-- A patient can ask a doctor for an appointment; asking shares their contact details with that doctor
ALTER TABLE "Lead" ADD COLUMN "requestedAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN "requestNote" TEXT;
