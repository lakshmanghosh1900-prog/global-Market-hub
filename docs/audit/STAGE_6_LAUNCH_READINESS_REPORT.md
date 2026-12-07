# Stage 6 Model A vs Model B launch readiness
Date: 2026-12-07. Local remediation/testing/documentation authorized only. Production deployment remains NOT AUTHORIZED until explicit Human Owner sign-off.

## Precondition
BLOCKED: docs/remediation/STAGE_5_VERIFICATION.md is absent at entry. Stage 5 source and tests exist but cannot substitute for a missing signed-off baseline. Existing s5-health-tests.log reports four tests passed; it has no recorded native exit code. Stage 4 documented baseline is 51 tests. Current full regression totals are recorded in Stage 6 verification summary.

## Ten-dimension assessment
| Dimension | Model A: Deals-only | Model B: Full product comparison |
|---|---|---|
| Code readiness | Deals routes, disclosure and attribution implemented; local gates only | Product/search code exists; normalized comparison and complete acceptance evidence pending |
| Provider entitlement | BLOCKED: owner must confirm Cuelinks campaigns, transactions and postback access | BLOCKED: Flipkart bulk catalog/version entitlement and comparison permissions unverified |
| Data availability | BLOCKED: live authorized offer feed, expiry and merchant/subid retention untested | BLOCKED: complete, fresh, normalized catalog and cross-merchant matching unverified |
| Revenue attribution | Decimal and replay unit tests; real DB atomicity and provider signature contract pending | Same gaps plus multi-provider attribution and settlement evidence |
| Infrastructure | Health configuration checks and Docker/CI source; no container, hosted cron or CI execution certification | Same gaps plus catalog throughput/storage/load capacity |
| Legal readiness | Fail-closed notices and optional chat consent tested locally; owner legal review pending | Same gaps plus catalog licensing/processing assessment |
| Security | Session/rate/HMAC guardrail tests; process-local limitations; 1 moderate production and 20 full-tree findings remain | Same findings plus larger ingestion attack surface |
| Operating cost | No measured bill or certified forecast; narrower deals data scope | Larger ingestion/search/storage workload; no measured cost evidence |
| Recovery | Migration prepared only; restore/rollback rehearsal and verified backups pending | Additional catalog rebuild/reindex/replay recovery required |
| Launch blockers | Stage 5 baseline, dependency risk disposition, live DB/provider/domain/legal and sign-off | All Model A blockers plus bulk entitlement, catalog matching, freshness and scale tests |

Recommendation: retain Model A as conditional fast-track target. Neither model is approved to launch. Defer Model B until post-launch Phase 3; no date/cost estimate is certified.

## Historical reconciliation
The existing register explicitly labels its headings RECONSTRUCTED and semantic reconciliation incomplete. Original finding definitions and individual priorities are missing. Therefore no historical ID, remediation record or workstream can honestly be marked closed from its identifier alone. Local evidence below supplements the register without inventing missing semantics.

### All 46 finding IDs
| ID | Recorded historical disposition | Stage 6 closure |
|---|---|---|
| BUS-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| BUS-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| BUS-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| BUS-04 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| BUS-05 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| PRV-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| PRV-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| PRV-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| PRV-04 | BLOCKED | BLOCKED: original definition/acceptance mapping missing |
| PRV-05 | BLOCKED | BLOCKED: original definition/acceptance mapping missing |
| PRV-06 | BLOCKED | BLOCKED: original definition/acceptance mapping missing |
| FE-01 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| FE-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| FE-03 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| FE-04 | NOT RUN | BLOCKED: original definition/acceptance mapping missing |
| FE-05 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| ADM-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| ADM-02 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| ADM-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DATA-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DATA-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DATA-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DATA-04 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DATA-05 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-04 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-05 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-06 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-07 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-08 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-09 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| SEC-10 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| LEG-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| LEG-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| LEG-03 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| LEG-04 | PARTIALLY CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| INF-01 | BLOCKED | BLOCKED: original definition/acceptance mapping missing |
| INF-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| INF-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| INF-04 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| INF-05 | BLOCKED | BLOCKED: original definition/acceptance mapping missing |
| DOC-01 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DOC-02 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |
| DOC-03 | CONFIRMED | BLOCKED: original definition/acceptance mapping missing |

### All 36 remediation records
| Record | Mapped finding IDs | Current disposition |
|---|---|---|
| REM-01 | ADM-01, SEC-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-02 | ADM-02, SEC-08 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-03 | BUS-03, DATA-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-04 | FE-02, LEG-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-05 | BUS-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-06 | BUS-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-07 | BUS-04 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-08 | BUS-05 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-09 | PRV-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-10 | PRV-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-11 | PRV-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-12 | FE-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-13 | FE-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-14 | FE-05 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-15 | ADM-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-16 | DATA-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-17 | DATA-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-18 | DATA-04 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-19 | DATA-05 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-20 | SEC-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-21 | SEC-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-22 | SEC-04 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-23 | SEC-05 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-24 | SEC-06 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-25 | SEC-07 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-26 | SEC-09 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-27 | SEC-10 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-28 | LEG-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-29 | LEG-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-30 | LEG-04 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-31 | INF-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-32 | INF-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-33 | INF-04 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-34 | DOC-01 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-35 | DOC-02 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |
| REM-36 | DOC-03 | NOT VERIFIED: semantic mapping and per-record acceptance evidence pending |

### All 14 workstreams
Existing dependency graph and names are reconstructed (WORKSTREAMS.md). No semantic closure asserted.
| Workstream | Stage 6 evidence / remaining gate |
|---|---|
| WS-01 | Security tests run; full-tree vulnerability risk open; original semantic coverage NOT VERIFIED |
| WS-02 | Session/logout/rate tests; distributed store and runtime evidence pending; original semantic coverage NOT VERIFIED |
| WS-03 | Local build/regression; dependency risk and hosted CI pending; original semantic coverage NOT VERIFIED |
| WS-04 | Provider contract/entitlement BLOCKED OWNER; original semantic coverage NOT VERIFIED |
| WS-05 | Connector tests only; Flipkart live/bulk entitlement BLOCKED; original semantic coverage NOT VERIFIED |
| WS-06 | Mocked connector/deals tests; live Cuelinks contract BLOCKED; original semantic coverage NOT VERIFIED |
| WS-07 | Curated connector tests; authorized live catalog BLOCKED; original semantic coverage NOT VERIFIED |
| WS-08 | Unit data tests; real DB/concurrency/ingestion proof pending; original semantic coverage NOT VERIFIED |
| WS-09 | Attribution unit tests; live subid round-trip pending; original semantic coverage NOT VERIFIED |
| WS-10 | Decimal/idempotency unit tests; DB atomicity and settlement pending; original semantic coverage NOT VERIFIED |
| WS-11 | Source/unit UI checks; browser accessibility/responsive pending; original semantic coverage NOT VERIFIED |
| WS-12 | Legal fail-closed/consent tests; owner legal review pending; original semantic coverage NOT VERIFIED |
| WS-13 | Health tests/source infrastructure; Stage 5 report and restore/container evidence missing; original semantic coverage NOT VERIFIED |
| WS-14 | This report/local logs; historical definitions and owner approval pending; original semantic coverage NOT VERIFIED |

## Owner pre-launch checklist ? all pending, not execution authorization
1. Supply verified LEGAL_ENTITY_NAME, BUSINESS_ADDRESS, GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_EMAIL; approve notices, retention/rights process and lawful processing basis. Tests are not DPDP legal certification.
2. Confirm Cuelinks publisher/campaign entitlement; securely inject CUELINKS_API_KEY (or CUELINKS_KEY), CUELINKS_WEBHOOK_SECRET and any approved channel/base/endpoint settings. Confirm the exact raw-body HMAC header/payload, transaction paging/cursor format, and that converted deal links retain subid. Do not paste values into logs/docs.
3. Approve production DATABASE_URL and additive migration after backup, staging populated-data migration, concurrent duplicate/reversal/currency tests and restore rehearsal. prisma migrate deploy remains prohibited in this session.
4. Approve hosting, domain ownership, DNS/TLS and NEXT_PUBLIC_BASE_URL. Inject strong ADMIN_SECRET, HMAC_SECRET/approved redirect signing secret and CRON_SECRET through hosting secret management. Review process-local rate/session behavior across instances.
5. Recover and review Stage 5 verification baseline; execute container health, hosted scheduler, CI, alerting and backup/recovery tests in an authorized environment. Health currently reports dependenciesVerified=false and does not prove DB connectivity.
6. Resolve dependency vulnerabilities or explicitly approve documented residual risks after security review. Audit currently fails; no automatic release waiver exists.
7. Reconcile original 46 definitions, 36 record acceptance criteria and 14 workstreams. Record explicit Human Owner release sign-off separately. Local-code approval is not production deployment approval.

## Evidence limits
No live DB, provider, domain, TLS, CI, container runtime, restore or browser automation evidence was produced. Financial tests use mocked persistence. Missing prerequisites are BLOCKED / PENDING OWNER PREREQUISITE. No commit, push, pull, fetch, seed or migration deployment.
