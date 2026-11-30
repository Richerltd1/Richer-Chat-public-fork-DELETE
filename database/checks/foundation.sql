-- Read-only checks for the first foundation installation. No customer data.
SELECT check_name, passed FROM (VALUES
 ('13 application tables', (SELECT count(*)=13 FROM pg_tables WHERE schemaname='app')),
 ('RLS enabled on all 13 tables', (SELECT count(*)=13 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relkind='r' AND c.relrowsecurity)),
 ('RLS forced on 11 business tables', (SELECT count(*)=11 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relkind='r' AND c.relforcerowsecurity)),
 ('Runtime cannot log in or administer DB', EXISTS(SELECT 1 FROM pg_roles WHERE rolname='richer_runtime' AND NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole)),
 ('Anonymous has no application schema access', NOT has_schema_privilege('anon','app','USAGE')),
 ('Authenticated has no application schema access', NOT has_schema_privilege('authenticated','app','USAGE')),
 ('Anonymous cannot read migration ledger', NOT has_table_privilege('anon','public.richer_schema_migrations','SELECT')),
 ('Authenticated cannot read migration ledger', NOT has_table_privilege('authenticated','public.richer_schema_migrations','SELECT')),
 ('Migration source checksum matches', EXISTS(SELECT 1 FROM public.richer_schema_migrations WHERE name='001_foundation.sql' AND checksum='05bfa75bbe8f2fd766f1ef14edfa171f2d418d8e1d89f33c3c9f5eef8263278d')),
 ('No customers or staff provisioned', (SELECT count(*)=0 FROM app.contacts) AND (SELECT count(*)=0 FROM app.staff)),
 ('No live channel enabled', (SELECT count(*)=0 FROM app.channels WHERE enabled)),
 ('Runtime cannot modify staff', NOT has_table_privilege('richer_runtime','app.staff','INSERT') AND NOT has_table_privilege('richer_runtime','app.staff','UPDATE')),
 ('Runtime cannot enqueue outbound delivery', NOT has_table_privilege('richer_runtime','app.outbox','INSERT'))
) AS checks(check_name,passed);
