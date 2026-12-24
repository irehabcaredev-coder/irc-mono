-- Count wrong tries at an email code, so a code can be cancelled after a few of them
ALTER TABLE "Doctor" ADD COLUMN "otpAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Patient" ADD COLUMN "otpAttempts" INTEGER NOT NULL DEFAULT 0;

-- When the password was last reset; logins issued before it stop working
ALTER TABLE "Doctor" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
ALTER TABLE "Patient" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
