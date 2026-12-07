import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Report paths and rule names only. Never echo a matched credential.

const rules = [
  ["private-key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["aws-access-key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["github-token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["openai-key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}\b/],
  ["credential-assignment", /(?:HMAC_SECRET|ADMIN_SECRET|CRON_SECRET|CUELINKS_API_KEY|CUELINKS_WEBHOOK_SECRET)\s*=\s*["']?[A-Za-z0-9/+_-]{32,}/],
];
export function inspectFile(file, source) {
  const findings = [];
  if (/(?:^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith(".env.example")) findings.push("environment-file");
  for (const [name, pattern] of rules) {
    for (const match of source.matchAll(new RegExp(pattern.source, "g"))) {
      if (name === "credential-assignment") {
        const assignment = match[0].split("=").slice(1).join("=").replace(/^[\s"']+/, "");
        if (/^(?:placeholder|replace-with-|your_)/i.test(assignment)) continue;
      }
      findings.push(name);
    }
  }
  return findings;
}
if (process.argv.includes("--self-test")) {
  const assert = await import("node:assert/strict");
  assert.deepEqual(inspectFile(".env", ""), ["environment-file"]);
  assert.deepEqual(inspectFile("nested/.env.production", ""), ["environment-file"]);
  assert.deepEqual(inspectFile(".env.example", "ADMIN_SECRET=replace-with-a-long-random-admin-secret"), []);
  const synthetic = "HMAC" + "_SECRET=" + "z".repeat(40);
  assert.deepEqual(inspectFile("settings.txt", synthetic), ["credential-assignment"]);
  assert.deepEqual(inspectFile("settings.txt", "ADMIN_SECRET=replace-with-a-long-random-admin-secret\n" + synthetic), ["credential-assignment"]);
  assert.deepEqual(inspectFile("key.txt", "-----BEGIN " + "PRIVATE KEY-----"), ["private-key"]);
  assert.deepEqual(inspectFile("safe.ts", "export const enabled = true"), []);
  console.log("Secret-pattern positive/negative self-tests PASS");
} else {
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
let failures = 0;
for (const file of files) {
  // Inspect both index and working copy so unstaged edits cannot hide a staged secret.
  const versions = [execFileSync("git", ["show", `:${file}`], { maxBuffer: 16 * 1024 * 1024 })];
  try { versions.push(readFileSync(file)); } catch { /* Staged version remains checked. */ }
  for (const bytes of versions) {
    if (bytes.includes(0)) continue;
    for (const name of inspectFile(file, bytes.toString("utf8"))) {
      console.error(`${file}: ${name}`); failures++;
    }
  }
}
console.log(`Secret-pattern gate: ${files.length} tracked files inspected; ${failures} findings`);
process.exitCode = failures ? 1 : 0;

}
