# Security and operational requirements

Keep this repository private. Do not place customer exports, message histories, voice recordings, real tokens, signing keys or connection strings in Git, issues, pull requests or chat. `.env.example` contains variable names/placeholders only.

Before staging/production:

- Use separate runtime and migration DB credentials. Runtime must not be superuser, bypass RLS, own app tables or inherit an owner role. Never expose its credentials in frontend JavaScript.
- Supply a trusted HTTPS issuer, JWKS endpoint and audience. Staff enrollment is explicit, not public signup. Register exactly the intended three people initially. Disable staff in the DB to remove access even before token expiry.
- The optional browser key must be a Supabase `sb_publishable_*` key; secret/service-role/DB keys must never be substituted. The browser has memory-only sessions and no invitation or password-recovery handler yet. Finish and verify these flows on the private HTTPS host before sending staff invitations. Never publish staff emails from local planning files.
- Logout immediately clears this interface's in-memory identity and attempts provider logout for this session only. A network failure can prevent refresh-token revocation; issued JWTs expire separately. To revoke application access immediately, deactivate the staff membership using an authorized admin workflow.
- Place identity-provider and channel secrets in a secret manager. Configure key/token renewal, revocation and least privilege. Do not share a personal Meta/Gmail password with the app.
- Run behind verified HTTPS. Review reverse-proxy IP handling; this starter does not trust arbitrary forwarded IP headers. Replace process-local rate-limit storage before multi-instance deployment.
- Review role permissions against actual agent workflows. Audit records are append-only to the app role, but a privileged DB administrator remains able to alter database structures.
- Add a real migration backup/restore procedure and test a restore on a separate database. Never treat Git as a customer-data backup.
- Apply privacy, retention, opt-out, access and deletion requirements for real customer data. Do not infer legal or Meta compliance from passing unit tests.
- Add delivery workers only after consent, webhook-authentication, duplicate handling, retries, human handoff and kill-switch tests pass. Partial refunds, cancellations and other financial/CRM writes are out of scope.
- Independently review authentication/session handling, RLS, APIs and dependencies before handling real conversations.

Local test data is synthetic. No connector sends customer messages. No live data migrations are executed on startup.

Report security concerns privately to the repository owner; do not publish secrets or customer details in a public issue.
