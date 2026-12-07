import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { GET } from "@/app/api/health/route";

test("health is live with missing configuration and does not claim dependency readiness", async () => {
  const names = ["DATABASE_URL", "HMAC_SECRET", "AFFILIATE_REDIRECT_SECRET", "LEGAL_ENTITY_NAME", "GRIEVANCE_OFFICER_NAME", "GRIEVANCE_OFFICER_EMAIL", "BUSINESS_ADDRESS"];
  const saved = names.map(name => process.env[name]);
  try {
    names.forEach(name => delete process.env[name]);
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.status, "alive");
    assert.equal(body.configurationReady, false);
    assert.equal(body.dependenciesVerified, false);
    assert.ok(Object.values(body.readiness).every(value => value === false));
  } finally { names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; }); }
});

test("health and structured logs disclose booleans only, never synthetic secret values", async () => {
  const fixture = { DATABASE_URL: "postgresql://fixture:synthetic-password@127.0.0.1:9/fixture", HMAC_SECRET: "synthetic-signing-value", LEGAL_ENTITY_NAME: "Fixture Entity", GRIEVANCE_OFFICER_NAME: "Fixture Officer", GRIEVANCE_OFFICER_EMAIL: "officer@fixture.test", BUSINESS_ADDRESS: "Fixture Address" };
  const saved = Object.fromEntries(Object.keys(fixture).map(name => [name, process.env[name]]));
  const logs: string[] = [];
  const originalLog = console.info;
  try {
    Object.assign(process.env, fixture);
    console.info = (value) => { logs.push(String(value)); };
    const response = await GET();
    const text = await response.text();
    assert.equal(JSON.parse(text).configurationReady, true);
    for (const value of Object.values(fixture)) assert.ok(!text.includes(value) && !logs.join("").includes(value));
    assert.ok(!/stack|node_modules|postgresql:/.test(text));
    assert.equal(JSON.parse(logs[0]).event, "health_checked");
  } finally {
    console.info = originalLog;
    Object.keys(fixture).forEach(name => { if (saved[name] === undefined) delete process.env[name]; else process.env[name] = saved[name]; });
  }
});

test("Docker packaging has isolated stages, nonroot standalone runtime and no baked credentials", () => {
  const docker = readFileSync("Dockerfile", "utf8");
  for (const stage of ["deps", "builder", "runner"]) assert.match(docker, new RegExp(`FROM .+ AS ${stage}`));
  assert.match(docker, /USER node/);
  assert.match(docker, /\.next\/standalone/);
  assert.match(docker, /HEALTHCHECK/);
  assert.ok(!/DATABASE_URL|postgresql:\/\/|ARG .*SECRET|ENV .*SECRET/.test(docker));
  assert.ok(!/COPY \. \./.test(docker.split("AS runner")[1]));
  const ignored = readFileSync(".dockerignore", "utf8").split(/\r?\n/);
  for (const path of [".env*", ".git", "node_modules", ".next", "*.log", "*.dump", "*.sql", "docs/audit", "docs/verification"]) assert.ok(ignored.includes(path));
});

test("CI includes deterministic gates and a blocking audit without deployment", () => {
  const workflow = readFileSync(".github/workflows/pr-quality.yml", "utf8");
  for (const gate of ["npm.cmd ci --ignore-scripts", "prisma validate", "npm.cmd run typecheck", "npm.cmd run lint", "npm.cmd test", "npm.cmd run build", "node-version-file: .nvmrc", "npm.cmd audit --omit=dev", "check-secrets.mjs"]) assert.ok(workflow.includes(gate));
  assert.ok(!/vercel deploy|docker push|migrate deploy|\$\{\{\s*secrets\./.test(workflow));
  assert.equal(readFileSync(".nvmrc", "utf8").trim(), "24");
});
