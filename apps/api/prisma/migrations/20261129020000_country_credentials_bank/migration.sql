-- Country-first registration, US credentials, timezone, and bank details as their own optional record

CREATE TYPE "CertificationType" AS ENUM ('CCC_SLP', 'CCC_A');
CREATE TYPE "CredentialKind" AS ENUM ('RCI_CARD', 'ASHA_CERT');

ALTER TABLE "Doctor" ADD COLUMN "postalCode" TEXT;
ALTER TABLE "Doctor" ADD COLUMN "countrySelectedAt" TIMESTAMP(3);
ALTER TABLE "Doctor" ADD COLUMN "timezone" TEXT;
ALTER TABLE "Doctor" ADD COLUMN "certificationType" "CertificationType";
ALTER TABLE "Doctor" ADD COLUMN "certificationNumber" TEXT;
ALTER TABLE "Doctor" ADD COLUMN "certificationVerifiedAt" TIMESTAMP(3);
ALTER TABLE "Doctor" ADD COLUMN "stateLicenseNumber" TEXT;

-- Everyone registered so far is in India: they keep their data and get India's clock
UPDATE "Doctor" SET "countrySelectedAt" = "createdAt" WHERE "onboardingStep" <> 'EMAIL_VERIFIED';
UPDATE "Doctor" SET "timezone" = 'Asia/Kolkata' WHERE "country" = 'IND' AND "onboardingStep" IN ('AVAILABILITY_COMPLETE', 'PAYMENT_INFO_COMPLETE', 'COMPLETE');

ALTER TABLE "RciCardSubmission" ADD COLUMN "kind" "CredentialKind" NOT NULL DEFAULT 'RCI_CARD';

CREATE TABLE "DoctorBankAccount" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "accountEnc" TEXT NOT NULL,
    "accountLast4" TEXT NOT NULL,
    "bankCode" TEXT NOT NULL,
    "accountType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DoctorBankAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DoctorBankAccount_doctorId_key" ON "DoctorBankAccount"("doctorId");
ALTER TABLE "DoctorBankAccount" ADD CONSTRAINT "DoctorBankAccount_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
