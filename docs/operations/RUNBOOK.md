# Stage 5 operations runbook

Scope: Model A affiliate discovery only. Stage 6, production launch, migrations, seeds, provider calls, deployment and key operations require separate owner approval.

## Runtime and configuration

Docker and CI use Node 24; package engines permit Node 24–26. Windows uses npm.cmd and npx.cmd. Install locked dependencies with npm.cmd ci; validate schema with npx.cmd --no-install prisma validate. CI has only a synthetic loopback database URL for validation/build analysis, never production credentials, and no database service or deployment job.

Inject DATABASE_URL, HMAC_SECRET (or AFFILIATE_REDIRECT_SECRET), authentication configuration and approved provider credentials at runtime through a secret manager. Never pass them as Docker ARG/ENV build values. NEXT_PUBLIC_* values are public browser configuration: Next can compile them into bundles; they must contain no credentials. A configured boolean does not establish valid credentials or dependency availability.

Legal prerequisites: LEGAL_ENTITY_NAME, GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_EMAIL, BUSINESS_ADDRESS. Owner must supply accurate verified details; never fabricate them.

## Startup and monitoring

Build the standalone image only after authorization. Start with runtime environment injection, dropped capabilities, no-new-privileges, read-only root and a bounded writable /tmp where required. Run as the image's node user. Do not mount source, database dumps or the Docker socket into the application. Compose here provides local database/cache only; existing volume names and contents are preserved. Supply POSTGRES_USER and POSTGRES_PASSWORD privately; ports bind to loopback.

GET /api/health is unauthenticated, uncached and read-only. HTTP 200 means application liveness only. Check configurationReady separately; dependenciesVerified is always false because health never contacts the database/providers. It reports only allowlisted booleans and mode, not values, errors or internal paths. Probe an authenticated dependency workflow only with separate approval. Alert on 503, sustained 5xx and configurationReady=false. Health events use allowlisted structured logging; never add request bodies, URLs containing credentials, raw exceptions or env dumps. Other legacy error paths require review before claiming repository-wide logging sanitization.

## Backup and restore

Owner-approved, encrypted database backups belong outside image/source context with restricted access and retention. Never print connection strings. Do not delete named volumes or overwrite user data. Restore into an isolated database, verify integrity and tenant/attribution boundaries, and obtain migration/cutover approval before changing production. No backup/restore was executed in Stage 5.

## Incident containment and rollback

No dedicated verified application affiliate kill-switch is claimed. Disable outbound affiliate/redirect routes at the owner-controlled ingress (including /out, /api/v1/deals/redirect and /api/v1/redirect/token) or stop traffic to the service; confirm denial without following merchant links. Preserve attribution evidence and logs. Changes to runtime configuration, traffic and credentials require owner incident authorization. Roll back to a previously verified immutable application image with compatible schema; never automatically downgrade the database. Do not run migrations, seeds, destructive volume cleanup or key rotation as an automatic recovery action.

## Pending owner launch prerequisites

- Verified legal entity, address and grievance details; independent legal/DPDP review.
- Approved live provider accounts, credentials, affiliate terms and merchant permissions.
- Production database and explicit migration/backup/restore approval.
- Approved authentication, ingress, immutable image identity, dependency smoke and Docker runtime isolation evidence.
- Stage 4/5 recorded gates are local evidence only; no launch or Stage 6 authorization implied.
