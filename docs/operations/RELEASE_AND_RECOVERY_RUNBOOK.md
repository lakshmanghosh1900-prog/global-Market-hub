# Release and recovery runbook

Scope: owner-operated Model A affiliate deals. This document authorizes no deployment, live call, migration, payout or production change. Application health is configuration/liveness only; it does not prove database connectivity, provider entitlement or legal approval.

## Mandatory prerequisites before the five-minute smoke window

Obtain separate owner authorization for deployment, production schema migration and live provider calls. Resolve dependency advisories or obtain an explicit security risk decision; current local audit results are linked in the final report. Verify a production backup and isolated restore, PostgreSQL compatibility of migration 20261207000008_attribution_reconciliation against existing data, verified legal contacts/domain, TLS, Cuelinks scopes/merchant eligibility and approved transactions API contract. Confirm the provider's actual /transactions response, pagination, statuses, updated_since and subid semantics; existing fixture tests do not establish these. Webhook signature contract is application-defined and must be agreed before enabling provider delivery. Process-local admin sessions/rate limits are not distributed controls; deploy behind approved shared protection or restrict instance topology until verified. Docker build/run and CI execution need real evidence before production certification.

## Hosting environment keys (no values belong in Git or logs)

Set runtime secrets through Vercel/hosting secret management: DATABASE_URL (approved PostgreSQL runtime URL), HMAC_SECRET (independently random minimum 32 characters), ADMIN_SECRET (independently random minimum 32 characters), CRON_SECRET (independent strong random value), CUELINKS_API_KEY (owner's entitled key). Use CUELINKS_API_KEY consistently rather than a conflicting CUELINKS_KEY alias. HMAC_SECRET is required for guest state; do not substitute only AFFILIATE_REDIRECT_SECRET.

Set public/build configuration: NODE_ENV=production, NEXT_PUBLIC_BASE_URL to the verified HTTPS origin, NEXT_PUBLIC_COUNTRY_DEFAULT=in, NEXT_PUBLIC_BRAND_NAME and BRAND_NAME to the owner's brand. NEXT_PUBLIC_* is public and may be baked into client bundles; changing it requires a new approved build.

Set verified owner information: LEGAL_ENTITY_NAME, GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_EMAIL, BUSINESS_ADDRESS. Missing/placeholder values keep legalReady=false and suppress Organization JSON-LD. These fields are not legal certification.

Provider configuration used by code: CUELINKS_API_BASE=https://developers.cuelinks.com/pub_api/v3, CUELINKS_ENDPOINT_CAMPAIGNS=/campaigns, CUELINKS_ENDPOINT_OFFERS=/offers, CUELINKS_ENDPOINT_LINKS_CONVERT=/links/convert, CUELINKS_TRACKING_HOSTS=clnk.in,linksredirect.com (owner must confirm approved hosts). Reconciliation currently uses /transactions directly; setting CUELINKS_ENDPOINT_TRANSACTIONS does not change that implementation. Configure CUELINKS_WEBHOOK_SECRET only after provider signature compatibility is confirmed. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY only for separately approved authentication. Do not set delivery credentials or enable real email/WhatsApp as part of Model A launch. Leave GUEST_LEGACY_MIGRATION_UNTIL unset unless a controlled legacy transition is explicitly approved.

## Owner-only migration procedure

Not executed by this agent. In an approved maintenance session with a secure DATABASE_URL and the matching locked release checkout:

```powershell
npx.cmd prisma validate
npx.cmd prisma migrate status
npx.cmd prisma migrate deploy
npx.cmd prisma migrate status
```

Do not run reset, db push or seeds. Record migration exit codes and schema state without printing connection strings. Stop on any error; do not retry blindly or roll back schema automatically. Migration execution can exceed five minutes and must finish before the smoke window.

## Five-minute live smoke checklist (after all prerequisites)

This is a five-minute observation plan, not a promise that provisioning, legal review or ingestion finishes in five minutes. Do not proceed past a failed item. Prepare $base from the verified hosting origin and $env:CRON_SECRET via a secure session; never echo either credential headers or provider payloads.

0:00?1:00: Owner deploys the approved immutable release with its matching schema only under separate authorization. GET $base/api/health must be HTTP 200, status=alive, environment=production, database=configured, providers.cuelinks=true, legalReady=true, dependenciesVerified=false. The last field deliberately stays false; perform separately authorized real DB checks. Confirm HTTPS and no secrets in JSON.

1:00?2:00: Open / and /in/deals. Confirm merchant names, source offer window/unknown expiry, per-card affiliate disclosure, accurate empty state, no fixture products and privacy/storage controls. Missing legal information blocks launch even when health is HTTP 200.

2:00?3:00: With explicit live-read/write approval, trigger offers sync once:

```powershell
$base = $env:NEXT_PUBLIC_BASE_URL.TrimEnd('/')
$headers = @{ Authorization = "Bearer $($env:CRON_SECRET)" }
$sync = Invoke-RestMethod -Method Get -Uri "$base/api/cron/cuelinks-deals-sync" -Headers $headers
$sync | Select-Object success,status,mode,fetched,synced,preservedExisting
```

Require success=true and inspect fetched/synced/rejected counts. A zero-offer or preservedExisting result is not proof of usable live offers. Verify approved records/lastSync in the owner's database view and visible valid cards on /in/deals. Do not click merchant destinations unless separately authorized; link opening can create affiliate requests. Stop on 401/403/429/5xx or parsing failure; retain previous offers and investigate. Large feeds may require a longer approved window.

3:00?4:00: Only after verifying transactions scope/contract and authorizing ledger writes, reconcile once:

```powershell
$reconciliation = Invoke-RestMethod -Method Get -Uri "$base/api/cron/reconcile" -Headers $headers
$reconciliation | Select-Object success,processed
```

Require success=true; verify IngestRun source=cuelinks-reconciliation status=success and expected cursor/watermark. An empty processed result does not prove conversions. Review /admin/revenue through an authenticated approved channel: amounts separated by currency/status, unmatched clicks flagged, no duplicate transactions or double commission. Never interpret clicks as earnings. Do not enable webhooks, payouts or schedule repeated financial writes until real DB concurrency/idempotency checks pass.

4:00?5:00: Verify health again, redacted error logs, offer expiry, cron authorization (missing bearer must be 401) and alerts/monitoring. Confirm cron availability/schedules on the actual hosting plan. Reconciliation is not assumed scheduled; configure only after owner approval and entitlement evidence. If any result is unknown, keep launch gate closed and record AWAITING OWNER / EXTERNAL.

## Backups, restore and rollback

Use provider-managed encrypted snapshots/PITR plus a tested logical backup. In an approved operator session use secure libpq service/pgpass configuration rather than a connection string on the command line:

```powershell
pg_dump --dbname="service=gmh_backup" --format=custom --file="approved-private-location/gmh-before-release.dump"
pg_restore --list "approved-private-location/gmh-before-release.dump"
pg_restore --dbname="service=gmh_restore_isolated" --no-owner --exit-on-error "approved-private-location/gmh-before-release.dump"
```

The service names and private location are operator configuration placeholders, not existing resources. The restore target must be isolated and empty, never the production database. Do not add --clean. Verify row counts, foreign keys, offer validity, Decimal currency totals, duplicate events, user isolation and read/write tests there; record restore duration and recovery point. List validation alone is not restore verification. No backup or restore has been executed here.

On incident: owner disables affected ingress/cron/webhooks; retain click/ledger audit evidence and redact sensitive logs. Roll application traffic to a previously verified immutable version only when backward-compatible with the current schema. No automatic schema downgrade, migration deletion, credential rotation or data deletion. If a restore is necessary, obtain explicit approval and restore to a separate instance, validate loss window and financial reconciliation, then perform owner-controlled cutover. Database and external affiliate side effects are not guaranteed reversible.

## Container acceptance (still requires Docker access)

The image uses Node 24 multi-stage standalone output, copied public/static assets, USER node, no database build ARG/ENV, runtime configuration injection and a liveness HEALTHCHECK. Owner must build/run in an authorized Docker environment, verify effective UID, health transitions, public assets and denied secret/dump paths in image layers. Do not claim container readiness from source tests alone. Supply writable cache/tmp only where demonstrated necessary; do not mount source, secrets files, SQL dumps or Docker socket. Pin an approved base digest and review image CVEs before release.

## CI policy

pr-quality.yml runs isolated local gates and a blocking production audit with an artifact even on failure. A nonzero audit does not get silently downgraded. ci.yml remains an existing additional workflow. Neither workflow deploys or migrates. The regex gate inspects staged/index and working tracked content, but is a lightweight pattern check rather than a guarantee that arbitrary secrets cannot be committed. Real GitHub run evidence remains external.
