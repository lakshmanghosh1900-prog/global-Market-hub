# Dependency risk audit ? Stage 6
Date: 2026-12-07. Read-only registry audit in isolated source/dependency copy; no install, update or live affiliate request. Counts are npm package findings, not unique advisory counts.

| Scope | Critical | High | Moderate | Low | Total | Exit |
|---|---:|---:|---:|---:|---:|---:|
| Production (--omit=dev) | 0 | 0 | 1 | 0 | 1 | 1 |
| Full tree | 13 | 0 | 7 | 0 | 20 | 1 |

## Affected packages
| Package | Severity | npm fixAvailable |
|---|---|---|
| @eslint-community/eslint-utils | critical | False |
| @typescript-eslint/eslint-plugin | critical | False |
| @typescript-eslint/parser | critical | False |
| @typescript-eslint/type-utils | critical | False |
| @typescript-eslint/typescript-estree | moderate | False |
| @typescript-eslint/utils | critical | False |
| cross-spawn | critical | False |
| eslint | critical | False |
| eslint-config-next | critical | False |
| eslint-import-resolver-typescript | critical | False |
| eslint-plugin-import | critical | False |
| eslint-plugin-jsx-a11y | critical | False |
| eslint-plugin-react | critical | False |
| eslint-plugin-react-hooks | critical | False |
| file-entry-cache | moderate | False |
| flat-cache | moderate | False |
| glob | moderate | False |
| minimatch | moderate | False |
| next | moderate | False |
| rimraf | moderate | False |

## Upgrade paths and residual risk
No dependency pins or lockfile changes were applied during Stage 6. npm reports fixAvailable=false for all affected packages. This does not prove that no upstream fixed release exists; compatible availability and install/build behavior were not verified.
- Next.js 15.5.28: advisory affected ranges extend through 15.5.28. Verify a supported release outside all three reported ranges; update next, eslint-config-next and platform SWC packages together, then regenerate the lockfile and rerun all gates. No exact safe target is certified by this audit.
- cross-spawn: reported ranges include >=7.0.0 <7.1.1. Candidate range is >=7.1.1 within major 7, subject to published package availability, ancestor compatibility and independent install/regression evidence. Do not force an unverified override.
- Legacy ESLint dependency chain: propagated critical findings include cross-spawn; cache/glob/minimatch/rimraf findings are separate. Upgrade ancestors to versions whose complete resolved tree falls outside every advisory range; a major ESLint/Next migration is not authorized as an assumed safe patch.
- Critical dev-tool findings affect build/CI execution trust even though omitted from production audit. Avoid processing untrusted command arguments; risk is NOT resolved by omitting dev dependencies at runtime.
Before versus after: identical audit counts; vulnerability remediation remains OPEN. Local regression success is not a clean security audit.

## Advisory evidence
- cross-spawn: Command injection on Windows when spawning batch files: https://github.com/advisories/GHSA-ghv9-86vm-4v8m; affected `>=7.0.0 <7.1.0`.
- cross-spawn: Argument injection on Windows via backslashes before a double quote: https://github.com/advisories/GHSA-m6qr-m48x-3xhh; affected `>=7.0.4 <7.1.0`.
- cross-spawn: Command injection on Windows when the command is not a plain program name or path: https://github.com/advisories/GHSA-w3gc-668g-rf8f; affected `>=7.0.0 <7.1.1`.
- Glob: Absolute `ignore` pattern silently bypassed when `root`/`cwd` path contains braces: https://github.com/advisories/GHSA-c6wh-w8c3-cv3g; affected `<=14.0.5`.
- minimatch has potential denial of service via globparts amplification: https://github.com/advisories/GHSA-g3hv-75wg-m249; affected `>=7.0.0 <11.0.1`.
- minimatch: minimatch.escape() output matches more or less than the literal input: https://github.com/advisories/GHSA-c859-jr93-m5j4; affected `>=7.4.0 <=11.0.7`.
- Next.js: SVG rejection bypass in the image optimization: https://github.com/advisories/GHSA-7qx7-33qx-rqx2; affected `>=15.0.0 <=15.5.28`.
- Next.js: HttpOnly cookie exposure through internal response header on Next.js Edge runtime routes: https://github.com/advisories/GHSA-f3mh-rxg3-f5g2; affected `>=15.0.0 <=15.5.28`.
- Next.js: Cross-client response injection and disclosure in self-hosted Next.js applications forwarding fetched responses: https://github.com/advisories/GHSA-pc58-hwjq-p385; affected `<=15.5.28`.

Raw JSON: docs/verification/stage6/final-command-0.log and final-command-1.log. Both audit commands exit 1 because findings are present. No production release approval.
