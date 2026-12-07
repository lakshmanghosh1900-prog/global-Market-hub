# Stage 1 verification — 2026-12-07

Scope: session invalidation/logout, opt-in legacy guest migration, bounded process-local sliding-window rate limiting. No Stage 2–5 execution, commits, pushes, or production migration in this continuation.

Final execution results:
- node --import tsx --test tests/session-security.test.ts tests/admin-origin.test.ts tests/rate-limit.test.ts — exit 0; 7 passed, 0 failed.
- npm.cmd run typecheck — exit 0.
- npm.cmd run lint — exit 0.
- npm.cmd test — exit 0; 42 passed, 0 failed.
- git diff --check — exit 0.

Raw output: docs/verification/s1-0.log through s1-4.log (logs may be ignored by Git). Initial typecheck failed with TS2802; Map iteration was corrected using Array.from and all five gates reran successfully.

Operational limits:
- Admin nonce allowlist is process-local, capped at 4096 entries; expiry is eight hours. Restart or capacity eviction invalidates sessions. Multi-worker routing can require reauthentication; shared storage is required for coherent distributed sessions.
- Limits are 60 requests per minute per endpoint per worker, shared among visitors. Forwarded client-IP headers are deliberately not trusted. Horizontal scaling multiplies the effective limit; shared storage is required for distributed enforcement.
- Unsigned guest UUID migration requires GUEST_LEGACY_MIGRATION_UNTIL set to an ISO timestamp. During this temporary opt-in window a valid legacy UUID keeps its existing lookup key and requests a signed replacement cookie. Signed malformed/forged tokens cannot downgrade to legacy. Without the window unsigned cookies fail closed. Unsigned UUID possession cannot prove ownership; enable only for a controlled transition and remove promptly.
- No database integration or multi-instance production tests were performed. These local gates are not a distributed deployment certification.
