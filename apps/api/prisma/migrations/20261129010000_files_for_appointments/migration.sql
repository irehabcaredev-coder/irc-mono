-- Files can be filed under the appointment they were shared for (a report uploaded during a call, for example)
ALTER TABLE "UploadedFile" ADD COLUMN "appointmentId" TEXT;
CREATE INDEX "UploadedFile_appointmentId_idx" ON "UploadedFile"("appointmentId");
ALTER TABLE "UploadedFile" ADD CONSTRAINT "UploadedFile_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UploadSession" ADD COLUMN "appointmentId" TEXT;
