-- The expertise list is more detailed now: "Tinnitus, dizziness and balance" became Tinnitus and Balance, and
-- "Hearing aids and cochlear implants" became Hearing aids and Cochlear implants. A clinician who ticked an old combined
-- item had claimed both halves, so they keep both. Everything else is untouched.
UPDATE "Doctor"
SET "concerns" = ARRAY(
    SELECT DISTINCT e FROM unnest(
        array_remove(array_remove("concerns", 'TINNITUS_BALANCE'), 'HEARING_AIDS')
        || CASE WHEN 'TINNITUS_BALANCE' = ANY("concerns") THEN ARRAY['TINNITUS', 'BALANCE'] ELSE ARRAY[]::text[] END
        || CASE WHEN 'HEARING_AIDS' = ANY("concerns") THEN ARRAY['HEARING_AIDS', 'COCHLEAR_IMPLANTS'] ELSE ARRAY[]::text[] END
    ) AS e
)
WHERE 'TINNITUS_BALANCE' = ANY("concerns") OR 'HEARING_AIDS' = ANY("concerns");
