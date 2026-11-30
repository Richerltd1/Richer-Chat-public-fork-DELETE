// The migration ledger lives in public for CLI compatibility, but is not a
// client-facing Data API table. Supabase may apply default client grants.
export const ledgerSetupSQL = `
CREATE TABLE IF NOT EXISTS public.richer_schema_migrations (
  name text PRIMARY KEY,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.richer_schema_migrations FROM PUBLIC;
ALTER TABLE public.richer_schema_migrations ENABLE ROW LEVEL SECURITY;
DO $ledger_grants$ DECLARE client_role text; BEGIN
  FOREACH client_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=client_role) THEN
      EXECUTE format('REVOKE ALL ON public.richer_schema_migrations FROM %I',client_role);
    END IF;
  END LOOP;
END $ledger_grants$;
`;
