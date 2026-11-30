# Implementation status

## Implemented and locally tested

- Private-repository-ready source with a locked package graph and no real credentials.
- Server API with fail-closed identity/configuration, DB-backed staff membership and manager-only endpoints.
- PostgreSQL schema and RLS, tested with a real PostgreSQL engine compiled to WASM (PGlite).
- Shared queue reads, contact phone, versioned conversation update and idempotent internal notes.
- Transactional append-only application audit, strict request schemas, security headers and rate limiting.
- Tests for invalid/expired identity, spoofed roles, cross-workspace IDs, direct DB policy enforcement, duplicate requests and transaction rollback.
- Approved Supabase staging schema installed through its authenticated SQL Editor; 13 hosted permission/structure checks passed. See `STAGING-VERIFICATION.md` for the exact limited scope.
- Optional manual first-install export with transaction, existing-schema guard, migration checksum and a protected ledger. 41 local tests pass, including the new installer tests.

## Not implemented or not externally validated

- Hosted application server; restricted server-to-cloud PostgreSQL credentials and runtime connection; managed identity-provider configuration and actual accounts for the two agents and manager.
- Production login UI, session/refresh/logout lifecycle and connection of the prototype UI to the API.
- Live Gmail/WhatsApp/Fireberry connections, live credentials, consent tracking, approved-template synchronization, provider delivery receipts and background workers.
- Persisted template/macro/automation CRUD and execution through the protected API (the standalone prototype demonstrates these locally only).
- Complete message-history pagination beyond the first page and complete audit pagination.
- Attachment object storage, content scanning and signed private downloads.
- Backups/restores, production monitoring/alerts, multi-instance rate-limit storage, production load/concurrency tests and an independent security review.
- Bot/AI support, live Meta policy certification, migration from Glassix or Chatwoot, financial actions or CRM mutations.

The initial foundation commit did not deploy services. A later setup installed only the empty database schema in an approved Free staging project. No paid service activation or live company-system update occurred. Do not call this release production-ready.
