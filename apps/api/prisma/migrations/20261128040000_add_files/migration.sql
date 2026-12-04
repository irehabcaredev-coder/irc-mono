-- Files shared in a patient-doctor thread, and the short-lived links used to upload from another device
CREATE TYPE "FileKind" AS ENUM ('REPORT', 'PRESCRIPTION');

CREATE TABLE "UploadedFile" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "uploadedBy" "MessageSender" NOT NULL,
    "kind" "FileKind" NOT NULL DEFAULT 'REPORT',
    "name" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UploadedFile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UploadedFile_storageKey_key" ON "UploadedFile"("storageKey");
CREATE INDEX "UploadedFile_leadId_createdAt_idx" ON "UploadedFile"("leadId", "createdAt");
ALTER TABLE "UploadedFile" ADD CONSTRAINT "UploadedFile_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UploadSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "uploader" "MessageSender" NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UploadSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UploadSession_tokenHash_key" ON "UploadSession"("tokenHash");
CREATE INDEX "UploadSession_leadId_idx" ON "UploadSession"("leadId");
ALTER TABLE "UploadSession" ADD CONSTRAINT "UploadSession_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
