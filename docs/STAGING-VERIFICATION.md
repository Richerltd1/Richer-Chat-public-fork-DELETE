# Staging verification — 2026-11-30

## Approved target

- Supabase organization: Richer; Free plan observed in the dashboard.
- Project reference: `bvhvdisopgvpwivatifd`.
- Dashboard: https://supabase.com/dashboard/project/bvhvdisopgvpwivatifd
- The owner explicitly confirmed that this project is for the new service desk.
- Existing region is Northeast Asia (Seoul), `ap-northeast-2`; it was not changed. Reassess deployment latency and data-location requirements before production.

## Before installation

Read-only SQL confirmed: no `app` schema, zero `public` tables, zero `app` tables and no pre-existing `richer_runtime` role. No company production system was used as a migration target.

## Installed

The exported manual installer was pasted into the project's SQL Editor. The editor contents were copied back and SHA256-checked against the local export before execution. The editor's **Run and enable RLS** option was used when its safety notice appeared.

- Migration: `database/001_foundation.sql`.
- Source SHA256: `05bfa75bbe8f2fd766f1ef14edfa171f2d418d8e1d89f33c3c9f5eef8263278d`.
- Local manual-export SHA256 (LF normalized): `113ceaf1272ba396e5a3a1d5f4dddd33fa6b0b92031459782719043157807f65`.
- Cloud result: 13 application tables; 13 with RLS; zero application staff, zero customer records and zero enabled channels.
- `richer_runtime` is a NOLOGIN group role, not a usable DB-login credential. No DB password or service-role API key was copied into the app or chat.

## Checks actually performed

All 13 checks in `database/checks/foundation.sql` returned true: table/RLS counts, forced RLS on the 11 business tables, safe runtime-role flags, no anonymous/authenticated schema access, no client access to the migration ledger, the exact source checksum, empty customer/staff data, no live channels, no runtime staff writes and no runtime outbox enqueue privileges.

41 local tests passed using PGlite and temporary signing keys. Those local test identities were not copied into Supabase. The cloud checks above are metadata/privilege checks, not a full hosted end-to-end authentication, tenancy or concurrency test.

## Still not live

No hosted application server, production login/session UI, staff Auth accounts, browser-to-API connection, restricted DB-login credential, Gmail/WhatsApp/CRM connection, bot or delivery worker was provisioned by this step. The public fictional-data demo is unchanged. Backup/restore and a security review are still required before real data.

The Supabase plugin was not needed or installed. Setup used the already authenticated dashboard; source code and a repeatable verification query are retained in the private repository.
