-- What each doctor treats, in detail. Used only to match patients' concerns; never shown publicly.
ALTER TABLE "Doctor" ADD COLUMN "concerns" TEXT[] DEFAULT ARRAY[]::TEXT[];
