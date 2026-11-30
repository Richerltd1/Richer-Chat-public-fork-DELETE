# Supabase staging without an agent plugin

The Supabase plugin is optional. Initial setup can use the authenticated dashboard SQL Editor, without copying a service-role key or database password into chat.

## Before running SQL

- Confirm the exact approved project in the dashboard URL and its organization/plan.
- Use a new staging project, not the public demo and not an existing company production database.
- Check for an existing `app` schema, custom tables and migration history first.
- This application uses its own Fastify server and a restricted PostgreSQL role. Do not expose the `app` schema through the Supabase Data API or put a service-role/database credential in the frontend.
- Keep Gmail, WhatsApp and all message-delivery connections disabled.

## Initial manual installation

Run `pnpm db:manual` locally to print the transaction generated from the exact current `database/001_foundation.sql`. Review it, then paste it into the approved project's SQL Editor. The command itself opens no network connection.

The generated SQL uses a transaction and advisory lock, refuses existing installations, creates the 13 empty application tables with RLS and records the source checksum. Its public migration ledger has RLS and explicit client-grant revocations, including Supabase's default `anon`, `authenticated` and `service_role` roles when present. No staff identities, customers or real channels are provisioned by this step.

Do not re-run the manual installer after success. Later CLI migration runs can recognize the recorded checksum. If a SQL error leaves a transaction aborted, roll it back and inspect the cause; do not delete a schema to make a retry pass.

## Still required after the schema is installed

1. Disable public Auth signup and configure asymmetric JWT signing, confirmed identities and redirect allowlists.
2. Have the owner choose/create credentials privately. Create a separate limited DB login with membership in `richer_runtime`; never run the application as the table owner or with a service-role credential.
3. Map the manager and the two approved agents to `app.staff` by exact verified Auth issuer and subject. Supabase dashboard accounts are not application staff accounts.
4. Configure the server's environment through a private local environment or secret manager, with certificate verification enabled.
5. Implement and test browser login/session handling and the API-connected UI, then verify roles and isolation against this hosted database.
6. Test backup/restore before admitting any real customer data. Free staging is not a production-readiness or availability guarantee.

Creating the schema does not mean the website can log in or receive/send messages yet.
