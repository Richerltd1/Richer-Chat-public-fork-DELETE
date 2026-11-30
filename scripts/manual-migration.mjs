import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { ledgerSetupSQL } from './migration-ledger.mjs';

// A browser-only setup alternative. This prints SQL; it never connects to a DB.
// Keep the exact source checksum so later CLI runs recognize this installation.
export function makeManualMigration(source, name='001_foundation.sql') {
  if (name !== '001_foundation.sql') throw new Error('Unsupported manual migration');
  const checksum=createHash('sha256').update(source).digest('hex');
  return `-- Richer Service Desk: approved, empty staging database only.
-- No credentials, staff accounts, customers or delivery connections are created.
-- Source: ${name}; SHA256: ${checksum}
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SELECT pg_advisory_xact_lock(817203618);
${ledgerSetupSQL}
DO $manual_guard$ BEGIN
  IF EXISTS (SELECT 1 FROM public.richer_schema_migrations WHERE name='${name}') THEN
    RAISE EXCEPTION 'Already recorded. Inspect the existing installation; do not reapply.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='app') THEN
    RAISE EXCEPTION 'The app schema already exists. No existing schema will be changed.';
  END IF;
END $manual_guard$;
${source}
INSERT INTO public.richer_schema_migrations(name,checksum) VALUES('${name}','${checksum}');
COMMIT;
SELECT
  (SELECT count(*) FROM pg_tables WHERE schemaname='app') AS application_tables,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relkind='r' AND c.relrowsecurity) AS tables_with_rls,
  (SELECT count(*) FROM app.staff) AS staff_accounts,
  (SELECT count(*) FROM app.contacts) AS customer_records,
  (SELECT count(*) FROM app.channels WHERE enabled) AS live_channels;
`;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const source=await readFile(new URL('../database/001_foundation.sql',import.meta.url),'utf8');
  process.stdout.write(makeManualMigration(source));
}
