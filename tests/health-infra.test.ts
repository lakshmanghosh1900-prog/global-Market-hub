import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { GET } from "@/app/api/health/route";

test("health reports configuration only and never returns connection strings or provider secrets", async () => {
  const keys = ["DATABASE_URL", "CUELINKS_API_KEY", "CUELINKS_KEY", "LEGAL_ENTITY_NAME", "GRIEVANCE_OFFICER_NAME", "GRIEVANCE_OFFICER_EMAIL", "BUSINESS_ADDRESS"];
  const saved = keys.map(k => process.env[k]);
  try {
    keys.forEach(k => delete process.env[k]);
    const empty = await GET();
    assert.equal(empty.status, 200);
    const body = await empty.json();
    assert.equal(body.database, "unconfigured");
    assert.equal(body.providers.cuelinks, false);
    assert.equal(body.legalReady, false);
    assert.equal(body.dependenciesVerified, false);
    assert.ok(Number.isFinite(Date.parse(body.timestamp)));
    assert.ok(["production", "development", "test", "unknown"].includes(body.environment));
    assert.equal(empty.headers.get("cache-control"), "no-store");
    process.env.DATABASE_URL = "postgresql://synthetic:do-not-disclose@127.0.0.1:1/test";
    process.env.CUELINKS_API_KEY = "synthetic-provider-secret";
    Object.assign(process.env, { LEGAL_ENTITY_NAME: "Test Fixture", GRIEVANCE_OFFICER_NAME: "Test Officer", GRIEVANCE_OFFICER_EMAIL: "officer@fixture.test", BUSINESS_ADDRESS: "Fixture address" });
    const result = await (await GET()).text();
    assert.equal(JSON.parse(result).database, "configured");
    assert.equal(JSON.parse(result).providers.cuelinks, true);
    assert.equal(JSON.parse(result).legalReady, true);
    assert.ok(!result.includes(process.env.DATABASE_URL));
    assert.ok(!result.includes(process.env.CUELINKS_API_KEY));
    assert.ok(!/stack|node_modules|do-not-disclose/.test(result));
    process.env.CUELINKS_API_KEY = "placeholder";
    process.env.GRIEVANCE_OFFICER_EMAIL = "grievance@example.com";
    const invalid = await (await GET()).json();
    assert.equal(invalid.providers.cuelinks, false);
    assert.equal(invalid.legalReady, false);
  } finally { keys.forEach((k, i) => { if (saved[i] === undefined) delete process.env[k]; else process.env[k] = saved[i]; }); }
});

test("health imports no database or provider transport and Docker excludes sensitive build context", () => {
  const route = readFileSync("app/api/health/route.ts", "utf8");
  assert.ok(!/lib\/db|fetch\(|prisma\.|connect\(/.test(route));
  const docker = readFileSync("Dockerfile", "utf8");
  assert.match(docker, /USER node/);
  assert.match(docker, /AS builder/);
  assert.match(docker, /AS runner/);
  assert.match(docker, /\.next\/standalone/);
  assert.match(docker, /HEALTHCHECK.+\/api\/health/);
  assert.match(docker, /\/app\/public/);
  assert.ok(!/ENV\s+DATABASE_URL|ARG\s+DATABASE_URL|migrate deploy/.test(docker));
  const ignored = readFileSync(".dockerignore", "utf8").split(/\r?\n/);
  for (const path of ["*.sql", "docs/", "tests/", "data/*.csv", ".env*", ".git", ".next", "node_modules", "*.log"]) assert.ok(ignored.includes(path), path);
});

test("secret-pattern gate accepts placeholders but rejects environment files and credential patterns", () => {
  const output = execFileSync(process.execPath, ["scripts/check-secrets.mjs", "--self-test"], { encoding: "utf8" });
  assert.match(output, /self-tests PASS/);
});
