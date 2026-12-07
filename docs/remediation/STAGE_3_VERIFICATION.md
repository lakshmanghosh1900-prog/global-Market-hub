# Stage 3 verification — 2026-12-07

## Executed local gates
npx.cmd prisma validate — EXIT_CODE=0
node --import tsx --test tests/attribution-reconciliation.test.ts — EXIT_CODE=0
npm.cmd run typecheck — EXIT_CODE=0
npm.cmd run lint — EXIT_CODE=0
npm.cmd test — EXIT_CODE=0
git diff --check — EXIT_CODE=0

## Scope and evidence
Raw logs: docs/verification/s3-0.log through s3-5.log. Prisma generate completed with exit 0. Existing migration folders 00000000000000–00000000000007 were not edited. New migration prepared only; no migrate deploy or live database writes were executed. Initial schema-diff attempt from migration history failed because a shadow DB URL was required; regenerated SQL using schema-to-schema diff without database access.

## Operational contract and remaining verification
Webhook expects x-cuelinks-signature containing lowercase hex HMAC-SHA256 over the exact request body, signed with CUELINKS_WEBHOOK_SECRET (minimum 32 characters). Confirm this contract with the provider before enabling delivery; native provider compatibility is not certified. Payload contract: id string, sub_id optional string, sale_amount and commission exact decimal strings, currency uppercase ISO-style three letters, status matching CommissionStatus, updated_at ISO timestamp. Numeric JSON money is rejected rather than rounded.
Cron requires CRON_SECRET via Bearer authorization and configured CUELINKS_API_KEY (or CUELINKS_KEY). It reads /transactions using updated_since, page and per_page. Successful runs advance the persisted IngestRun watermark with a one-day overlap; failures retain the previous watermark. Provider payload and pagination compatibility remain external gates.
Postback event, transaction and commission writes share a serializable Prisma transaction. Unique event keys and network/externalId constraints protect duplicate accounting. Concurrent serialization failures return non-success and require retry. Unit tests exercise a fake persistence adapter; actual PostgreSQL rollback, uniqueness, concurrency, migration execution and populated-database backfill have NOT been integration-tested.
Missing or unknown sub_id retains the conversion as unattributed. Currency changes and stale/backward/terminal status changes are rejected. Rejected/reversed effective commission is zero. Admin revenue reports exact Decimal totals separately by currency and raw status, attributed order counts and ledger variance IDs.
Clicks are awaited before redirect and use server-minted UUIDs, signed guest identity, campaign and subId. Cuelinks conversion receives subid. Existing tracking URLs are passed to conversion for deals; successful provider round-trip and subid retention require credentialed testing.
Revenue endpoint returns protected JSON. Large-ledger report pagination/aggregation and live load testing remain future operational work.

## Governance status
Local command results above describe only executed checks. Stage 3 is NOT production-certified: real database financial/concurrency integration and credentialed provider tests remain unexecuted. No commit or push. Stages 4–5 were not performed.
