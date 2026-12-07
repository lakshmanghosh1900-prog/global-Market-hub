# Stage 4 verification

Date: 2026-12-07. Scope: Model A frontend honesty, legal fail-closed readiness and browser-storage notice only. Stage 5 was not started.

## Executed gate S4

| Command | Exit | Recorded output |
|---|---|---|
| npm.cmd run prisma:generate | 0 | [log](../verification/stage-4-rerun-1.txt) |
| node --import tsx --test tests/frontend-legal-safety.test.ts | 0 | [log](../verification/stage-4-rerun-2.txt) |
| npm.cmd run typecheck | 0 | [log](../verification/stage-4-rerun-3.txt) |
| npm.cmd run lint | 0 | [log](../verification/stage-4-rerun-4.txt) |
| npm.cmd test | 0 | [log](../verification/stage-4-rerun-5.txt) |
| npm.cmd run build | 0 | [log](../verification/stage-4-rerun-6.txt) |
| git diff --check | 0 | [log](../verification/stage-4-rerun-7.txt) |

All six required commands passed on the final Stage 4 source snapshot. No tests skipped or assertions weakened. The focused suite has four tests. Full-suite totals are recorded in stage-4-rerun-5.txt. Existing financial guardrail tests ran as part of regression; Stage 4 adds no financial writes or tenant model.

Checks ran in C:/Users/User/AppData/Local/Temp/gmh-local-audit-1klhm514 using copied source and independent copied dependencies. No local .env files were copied; provider/production credential variables were removed; DATABASE_URL pointed to a dummy loopback port 1. Prisma generation occurred only in that isolated copy to match existing schema changes. No migration or live provider/API request was made. git diff --check ran in the requested repository.

## Changes and tested behavior

- lib/products.ts: production queries explicitly require isFixture=false across listing, search, counts, detail and offer queries; production refuses fixture offer input. Empty and failing database results return empty/null rather than mock inventory. Mocked execution tests cover those negative paths, query predicates and development fallback; no production database behavior is claimed.
- Homepage shared component and root metadata describe affiliate deals and curated discovery. Deals show merchant attribution, end-date or unknown-expiry wording, disclosure per card and sponsored-link relationship. Source assertions protect these representations; responsive/browser interaction testing is not claimed.
- lib/legal-readiness.ts identifies missing, blank and placeholder owner fields. Legal pages and footer visibly flag required pending fields, without fake contacts. Organization JSON-LD is suppressed until all required owner fields and an HTTPS site URL are available. Safe JSON serialization rejects script-tag injection via escaping.
- components/consent-banner.tsx explains functional saved-item storage, optional device chat history, message processing and outbound affiliate referral identifiers. Accept and decline choices are explicit; preferences can be reopened. Chat history is not read or written without opt-in; withdrawal removes stored history. Unit tests verify default-off, acceptance, withdrawal, notification and storage-denied behavior. Cart/wishlist controls and existing retention behavior remain in place.

## Failures retained and corrected

Initial focused test failed because the old metadata description survived a text replacement; corrected the actual description. Typecheck found test typing issues and an isolated generated client older than existing financial schema; test casts were corrected and the isolated client regenerated. Initial full tests/build failed on that stale client; passing rerun logs supersede them without deleting the failed output.

## Boundaries and limitations

This is local S4 execution evidence, not DPDP compliance certification or production/launch approval. Owner/legal validation of entity, address, grievance details, lawful processing basis, retention, rights handling, language accessibility and any additional required notices remains external. An attempted official-document web lookup was rejected by the web tool; no legal conclusions rely on it. No browser DOM/keyboard automation or live merchant expiry verification was performed. The UI uses source-provided offer windows and asks visitors to confirm terms with merchants.

Pre-existing attribution/reconciliation, admin/security and other modifications were preserved. Stage 4 did not implement or authorize Stage 5. No commit, push, fetch, pull, deployment, credential rotation or production configuration changes.

Ignored-file preservation: 19112 original fingerprints checked; 110 changed. See stage-4-ignored-preservation.json. Final status is saved in stage-4-git-status.txt.

Preservation qualification: 110 ignored artifacts differ from the earlier full-audit fingerprint baseline. That baseline predates the additional repository work present at Stage 4 entry. No Stage 4 entry fingerprint was captured, so timing/provenance of those differences cannot be established. They were recorded and preserved, not reset or overwritten. Therefore ignored-artifact baseline equality is NOT VERIFIED; this does not invalidate the isolated passing S4 checks.

## Repeated Stage 4 verification

Current source rechecked at owner request. All six exact requested commands passed again in the isolated source/dependency copy; no additional application changes were needed. Full regression: 51 passed, zero failed/skipped.

| Command | Exit | Output |
|---|---|---|
| node --import tsx --test tests/frontend-legal-safety.test.ts | 0 | [log](../verification/stage-4-repeat-1.txt) |
| npm.cmd run typecheck | 0 | [log](../verification/stage-4-repeat-2.txt) |
| npm.cmd run lint | 0 | [log](../verification/stage-4-repeat-3.txt) |
| npm.cmd test | 0 | [log](../verification/stage-4-repeat-4.txt) |
| npm.cmd run build | 0 | [log](../verification/stage-4-repeat-5.txt) |
| git diff --check | 0 | [log](../verification/stage-4-repeat-6.txt) |

Fresh ignored-file baseline at this turn entry: 19339 files checked; 0 changed during verification. This resolves preservation evidence for this repeat only; earlier baseline differences remain recorded. No commit, push, deployment, production access or Stage 5 work. Legal qualification and lack of browser automation remain as documented above.
