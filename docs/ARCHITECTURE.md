# Architecture and boundaries

## Ownership

This repository is the independent Richer application. Chatwoot remains a separate interim service. The public, fictional-data prototype is a reference, not the production application. Do not attach real customer data or live tokens to the public demo.

## Current request path

1. Fastify applies body-size limits, security headers, no-store caching and process-local rate limits.
2. `jose` verifies an asymmetric JWT against the configured issuer, audience and signing keys. Missing, expired and invalid tokens are rejected.
3. PostgreSQL maps verified issuer + subject to an active staff record. Roles and workspace IDs from token claims, request bodies or headers are not used for authorization.
4. Each database transaction sets request-local identity/workspace context. Parameterized SQL and RLS scope business rows to the workspace.
5. Conversation updates use row locks and optimistic versions. Notes use idempotency keys. Business updates and audit insertion commit or roll back together.

The token's issuer/JWKS URL are server configuration, not client-supplied URLs. TLS certificate verification must not be disabled.

The separate `web/` interface uses the official Supabase JS SDK for existing-user password login when optional hosted Supabase settings exactly match the server issuer/JWKS/audience. `/client-config` reveals only the publishable key and origin after runtime readiness checks; no DB credential, secret key or staff list is exposed there. The browser keeps sessions in memory, ignores URL session detection and requires a fresh login after reload. It has no public signup or client-selected role. Invitation/password-setup/recovery flows and hosted end-to-end login are still pending; do not send invitations to an unfinished redirect URL.

The same-origin client sends the access token in the Authorization header, omits cookies, forbids redirects and escapes displayed text. Static assets have a restrictive CSP and no-store headers. UI operations handle stale versions without automatic mutation retries; local state is cleared on logout. Local-scope provider logout is best-effort and does not immediately invalidate already issued access JWTs. DB membership is checked on every authorized request.

## Database

`workspaces`, `staff`, `channels`, `contacts`, `conversations`, `messages`, `attachments`, `response_templates`, `macros`, `automation_rules`, `webhook_events`, `outbox`, `audit_logs`.

The initial app runtime can read permitted workspace data, update conversation state and insert internal notes/audit records. It has no staff-write privileges, no channel-activation privilege and no permission to read/write the outbox. The note insert policy rejects outgoing messages. Broader capabilities must be added deliberately with their own tests.

The migration/admin role is separate from the runtime login. Table owners, superusers, bypass-RLS roles and members of owner roles fail runtime readiness checks. Application-side role gates and RLS complement each other; neither is a replacement for secret isolation.

## Existing API

| Route | Access | Behavior |
| --- | --- | --- |
| `GET /` and fixed `/assets/*` allowlist | Public | Built login/UI assets only; no source or secret files |
| `GET /client-config` | Public | Publishable browser configuration only when runtime is ready |
| `GET /health` | Public | Process health; `liveDelivery: false` |
| `GET /ready` | Public | 503 until configuration, DB schema and role are safe |
| `GET /api/me` | Active staff | DB-backed identity and role |
| `GET /api/staff` | Active staff | Workspace names/roles, no identity-provider subjects |
| `GET /api/contacts/:id` | Active staff | Contact name, email, E.164 phone |
| `GET /api/conversations` | Active staff | Paginated queue; limit 1–100 and offset |
| `GET /api/conversations/:id` | Active staff | Detail and latest 200 messages, ascending for display, with older-history metadata |
| `GET /api/conversations/:id/messages` | Active staff | Earlier/history pages; limit 1–100 and offset, RLS scoped |
| `PATCH /api/conversations/:id` | Active staff | Versioned status, priority and assignee change |
| `POST /api/conversations/:id/notes` | Active staff | Internal note only, UUID idempotency key |
| `GET /api/admin/channels` | Manager | Disabled channel metadata, no secrets |
| `GET /api/admin/audit` | Manager | Latest 100 metadata-only audit records |

Hosted authentication/session tests and account onboarding are required before real use. An HTTP 200 on `/health` does not mean these checks or live delivery are ready.

## Future channel/bot layer — not active

Keep adapters separate: Gmail, WhatsApp Cloud API, optional Glassix and Chatwoot bot adapters, optional read-only Fireberry enrichment. Their shared domain should not depend on a vendor's browser UI.

Before enabling ingress/egress: verify webhook signatures or provider identity, handle replay/duplicates, correlate immutable provider IDs, refresh Gmail watches and authorization safely, enforce WhatsApp consent/template/window/quality rules, and implement bounded retries plus a dead-letter queue. A provider accepting a request is not proof of delivery.

Add one central per-conversation owner/handoff state before bots. Prevent two systems/bots from replying to the same conversation. Human handoff and an emergency stop are required design elements. No AI assistant/bot implementation is included in this phase.
