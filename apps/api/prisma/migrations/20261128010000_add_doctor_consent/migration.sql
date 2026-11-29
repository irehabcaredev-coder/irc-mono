-- Records when each doctor accepted the privacy notice at sign-up, and which version of it
ALTER TABLE "Doctor" ADD COLUMN "privacyConsentAt" TIMESTAMP(3);
ALTER TABLE "Doctor" ADD COLUMN "privacyConsentVersion" TEXT;
