-- Which ages a clinician sees, and whether they see patients online or in person.
ALTER TABLE "Doctor" ADD COLUMN "ageGroups" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Doctor" ADD COLUMN "consultationModes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Every appointment today is a video call, so every existing clinician is online. In-person is something each one
-- chooses to add. Ages stay empty (not said yet): the search still shows these clinicians, and they are asked to fill it in.
UPDATE "Doctor" SET "consultationModes" = ARRAY['ONLINE']::TEXT[];
