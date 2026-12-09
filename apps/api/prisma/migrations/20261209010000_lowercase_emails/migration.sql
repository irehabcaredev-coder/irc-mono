-- Emails are now compared in lower case. Fix the few saved with capitals or stray spaces, so those people can sign in
-- whichever way they type it. An address is skipped if lowering it would collide with another account (none today).
UPDATE "Patient" p SET "email" = lower(btrim("email"))
WHERE ("email" <> lower(btrim("email")))
  AND NOT EXISTS (SELECT 1 FROM "Patient" q WHERE q."email" = lower(btrim(p."email")) AND q."id" <> p."id");

UPDATE "Doctor" d SET "email" = lower(btrim("email"))
WHERE ("email" <> lower(btrim("email")))
  AND NOT EXISTS (SELECT 1 FROM "Doctor" q WHERE q."email" = lower(btrim(d."email")) AND q."id" <> d."id");
