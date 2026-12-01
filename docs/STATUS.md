# Implementation status

## Implemented and locally tested

- Private-repository-ready source with a locked package graph and no real credentials.
- Server API with fail-closed identity/configuration, DB-backed staff membership and manager-only endpoints.
- PostgreSQL schema and RLS, tested with a real PostgreSQL engine compiled to WASM (PGlite).
- Shared queue reads, contact phone, versioned conversation update and idempotent internal notes.
- Transactional append-only application audit, strict request schemas, security headers and rate limiting.
- Tests for invalid/expired identity, spoofed roles, cross-workspace IDs, direct DB policy enforcement, duplicate requests and transaction rollback.
- Approved Supabase staging schema installed through its authenticated SQL Editor; 13 hosted permission/structure checks passed. See `STAGING-VERIFICATION.md` for the exact limited scope.
- Optional manual first-install export with transaction, existing-schema guard, migration checksum and a protected ledger.
- Separate RTL purple web interface, built with esbuild: existing-user Supabase password login, server-confirmed membership, paginated queue, full contact phone, optimistic updates, idempotent internal notes, latest 200 messages and loading older history.
- Browser sessions are memory-only; no public signup, role selector or customer-data demo fallback. An unconfigured environment disables login. Logout clears local state and attempts local-scope provider revocation; access JWTs remain subject to expiry and DB membership checks.
- 57 local tests pass, including browser-client helper tests and HTTP/static/config/history tests. The disabled, unconfigured login screen was visually checked; this is not a real Supabase login test.

## Not implemented or not externally validated

- Hosted application server; restricted server-to-cloud PostgreSQL credentials and runtime connection; managed identity-provider configuration and actual accounts for the two agents and manager.
- Real hosted login verification, invitation acceptance, password setup/recovery and approved redirect URLs. No accounts or invitations have been created. The original public prototype remains unchanged and disconnected.
- Live Gmail/WhatsApp/Fireberry connections, live credentials, consent tracking, approved-template synchronization, provider delivery receipts and background workers.
- Persisted template/macro/automation CRUD and execution through the protected API (the standalone prototype demonstrates these locally only).
- Complete audit pagination (currently latest 100 entries). Message history does have an authenticated paging route.
- Attachment object storage, content scanning and signed private downloads.
- Backups/restores, production monitoring/alerts, multi-instance rate-limit storage, production load/concurrency tests and an independent security review.
- Bot/AI support, live Meta policy certification, migration from Glassix or Chatwoot, financial actions or CRM mutations.

The initial foundation commit did not deploy services. A later setup installed only the empty database schema in an approved Free staging project. No paid service activation or live company-system update occurred. Do not call this release production-ready.
