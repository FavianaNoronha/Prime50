-- Runs after every database change. Some hosts, such as Supabase, can offer every table on a web address of their own.
-- With row security on and no policy, that address gives nothing away. The app owns the tables, so it still reads and writes them.
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT c.oid::regclass AS name FROM pg_class c WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity
  LOOP EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t.name); END LOOP;
END $$;
