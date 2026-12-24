-- Every appointment is a video call. The choice between online and in-person visits was taken out of the product, so what
-- clinicians had ticked is no longer used.
ALTER TABLE "Doctor" DROP COLUMN "consultationModes";
