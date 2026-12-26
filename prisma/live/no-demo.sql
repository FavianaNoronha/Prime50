-- The demo people all have a password that is printed in the README, and one of them is an admin.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "User" WHERE email LIKE '%@demo.prime50.in') THEN
    RAISE EXCEPTION 'This database holds the demo people. Use a new, empty database for the live site.';
  END IF;
END $$;
