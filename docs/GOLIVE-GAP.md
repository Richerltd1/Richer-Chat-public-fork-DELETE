# Go-live gap analysis (Richer dev, 2026-12-06)

Baseline: `docs/STATUS.md` on `main` (57 local tests, staging schema 001 installed in Supabase Free `ap-northeast-2`, no hosted server, no real login, no channels).
Scope of this document: analysis and hosting proposal only. Nothing deployed, no real numbers/mailboxes touched.
Effort = dev-days for one developer, including tests (estimates, not commitments).

| # | Gap | What is missing | Effort | Needs from owner |
|---|-----|-----------------|--------|------------------|
| 1 | Hosted app server | Process supervision, TLS, domain, env/secret handling, deploy + rollback script | 1.5 | Domain/subdomain, hosting approval |
| 2 | DB connection | Limited login role in `richer_runtime`, pooled TLS connection from server to Supabase, region decision (Seoul is far from IL: ~250ms RTT) | 1 | Approve new/moved project region |
| 3 | Real login | Disable public signup, asymmetric JWT, redirect allowlist, invitation/recovery flow in Hebrew, map staff by issuer+sub | 2 | Names of manager + agents |
| 4 | WhatsApp Cloud API | Meta app/WABA, webhook signature check, inbound ingest, outbound via outbox, 24h window + template rules, delivery receipts, consent | 6–8 | Meta business verification, numbers, Meta spend approval |
| 5 | Gmail | OAuth app, watch/refresh, inbound threading, send, attachments | 5–6 | Google Workspace OAuth consent, mailboxes |
| 6 | Worker | Outbox processor, bounded retries, dead-letter queue, per-conversation owner/handoff state, emergency stop | 3–4 | none |
| 7 | Templates/macros persistence | CRUD + execution via protected API (prototype only today) | 2–3 | Template list (from Glassix inventory, step 2) |
| 8 | Attachments | Object storage, scanning, signed private downloads | 2–3 | Storage budget |
| 9 | Monitoring/alerts | Uptime, error alerts, structured logs, alert to our channel | 1 | none |
| 10 | Backups/restore | Backup schedule, tested restore (Free plan has none usable) | 1 + plan cost | Paid Supabase plan approval |
| 11 | Hardening | Shared rate-limit store if >1 instance, audit pagination, load test, independent security review | 3 | Review budget |
| 12 | Cutover prep | Data import of history (if wanted), parallel-run plan, rollback to Glassix | 2–3 | Eitan "yes" per number/mailbox |

Total to a usable staging with real login and test channel (rows 1,2,3,6, minimal 4 on a test number, 9): about 10–12 dev-days.
Total to production parity with Glassix inventory (all rows): about 30–38 dev-days. Row 4–5 dominate and depend on external approvals (Meta/Google), not on code.

## Hosting proposal

Constraints seen: the app is one Node 24 Fastify process; DB is Supabase; no Docker/nginx/Caddy installed on our server (4 vCPU / 8 GB, Hetzner); staff are in Israel; needs public HTTPS for WhatsApp/Gmail webhooks.

**Recommended (staging): our existing server + systemd + Cloudflare Tunnel.**
- Cost: 0. No inbound ports opened; TLS and hostname handled by Cloudflare; webhook URL is stable.
- Rollback: keep last 3 release dirs, symlink switch, `systemctl restart`.
- Risk: shares the host with other agents; fine for staging, not for production.

**Recommended (production, needs Eitan approval for spend): a dedicated small VM in EU (e.g. Hetzner CX22, ~5 EUR/month) with the same systemd layout, plus Supabase Pro in an EU region.**
- Separates blast radius from the agent server; backups/PITR come with Pro.

Alternatives considered: Fly.io/Render (simple, ~7–10 USD/month, cold-start and region quirks, fine as plan B); Vercel (not suited: long-lived server + worker).

## Order of work proposed
1. Rows 1, 2, 3 on staging with test users (step 3 of the task).
2. Row 6 skeleton + row 9.
3. Row 4 on a Meta test number (only if one exists).
4. Everything touching real numbers/mailboxes, spend, or agent access waits for explicit "yes" from Eitan.

## Open questions for Eitan/Oren (not blocking staging)
- Domain for the app. Region change for Supabase.
- Do we want Glassix history imported, or start clean?
- Repo ownership: transfer to Richerltd1 or admin access (right now we only have READ upstream and work in this fork).
