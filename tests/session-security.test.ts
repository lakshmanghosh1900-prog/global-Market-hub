import assert from "node:assert/strict";
import test from "node:test";
import { signGuestSession, readGuestSession } from "@/lib/guest-session";
import { adminCookieHeader, isAdminRequest, validAdminSession } from "@/lib/admin";

test("guest sessions reject missing secrets, tampering, malformed and expired tokens", () => {
  const original = process.env.HMAC_SECRET;
  try {
    delete process.env.HMAC_SECRET;
    assert.throws(() => readGuestSession(undefined), /not configured/);
    process.env.HMAC_SECRET = "a".repeat(40);
    const id = "12345678-1234-1234-1234-123456789abc";
    const token = signGuestSession(id, 100);
    assert.equal(readGuestSession(token, 100), id);
    assert.equal(readGuestSession(token + ".extra", 100), null);
    assert.equal(readGuestSession(token.replace(id, id.replace("1", "2")), 100), null);
    assert.equal(readGuestSession(token, 100 + 365 * 86400), null);
    process.env.HMAC_SECRET = "b".repeat(40);
    assert.equal(readGuestSession(token, 100), null);
  } finally { if (original === undefined) delete process.env.HMAC_SECRET; else process.env.HMAC_SECRET = original; }
});

test("admin cookies exclude credentials and enforce signature, expiry and origin", () => {
  const original = process.env.ADMIN_SECRET;
  try {
    process.env.ADMIN_SECRET = "admin-test-" + "z".repeat(40);
    const header = adminCookieHeader();
    assert.equal(header.includes(process.env.ADMIN_SECRET), false);
    const cookie = header.split(";")[0];
    const token = cookie.slice(cookie.indexOf("=") + 1);
    assert.equal(validAdminSession(token), true);
    assert.equal(validAdminSession(token, Math.floor(Date.now() / 1000) + 28801), false);
    assert.equal(validAdminSession(token + "x"), false);
    assert.equal(isAdminRequest(new Request("https://example.test/admin", { headers: { cookie } })), true);
    assert.equal(isAdminRequest(new Request("https://example.test/admin", { method: "POST", headers: { cookie, origin: "https://evil.test" } })), false);
    assert.equal(isAdminRequest(new Request("https://example.test/admin", { headers: { cookie: "gmh_admin_session=%ZZ" } })), false);
    delete process.env.ADMIN_SECRET;
    assert.equal(validAdminSession(token), false);
  } finally { if (original === undefined) delete process.env.ADMIN_SECRET; else process.env.ADMIN_SECRET = original; }
});


test("logout rejects replay and cross-origin logout preserves session", async () => {
  const { POST } = await import("@/app/admin/logout/route");
  const old = process.env.ADMIN_SECRET;
  try {
    process.env.ADMIN_SECRET = "k".repeat(40);
    const cookie = adminCookieHeader().split(";")[0];
    const token = cookie.slice(cookie.indexOf("=") + 1);
    const make = (origin: string) => new Request("https://example.test/admin/logout", { method: "POST", headers: { cookie, origin } });
    assert.equal((await POST(make("https://evil.test"))).status, 401);
    assert.equal(validAdminSession(token), true);
    const response = await POST(make("https://example.test"));
    assert.equal(response.status, 204);
    assert.match(response.headers.get("set-cookie")!, /Max-Age=0/);
    assert.equal(validAdminSession(token), false);
    assert.equal((await POST(make("https://example.test"))).status, 401);
  } finally { if (old === undefined) delete process.env.ADMIN_SECRET; else process.env.ADMIN_SECRET = old; }
});

test("legacy migration is time boxed and never downgrades a forged signature", async () => {
  const { legacyGuestSession } = await import("@/lib/guest-session");
  const old = process.env.HMAC_SECRET;
  const deadline = process.env.GUEST_LEGACY_MIGRATION_UNTIL;
  try {
    process.env.HMAC_SECRET = "k".repeat(40);
    const id = "12345678-1234-4234-8234-123456789abc";
    delete process.env.GUEST_LEGACY_MIGRATION_UNTIL;
    assert.equal(legacyGuestSession(id, 1000), null);
    process.env.GUEST_LEGACY_MIGRATION_UNTIL = new Date(2000).toISOString();
    assert.equal(legacyGuestSession(id, 1000), id);
    assert.equal(readGuestSession(signGuestSession(id)), id);
    assert.equal(legacyGuestSession(id, 2000), null);
    const forged = signGuestSession(id).slice(0, -1) + "z";
    assert.equal(readGuestSession(forged), null);
    assert.equal(legacyGuestSession(forged, 1000), null);
  } finally {
    if (old === undefined) delete process.env.HMAC_SECRET; else process.env.HMAC_SECRET = old;
    if (deadline === undefined) delete process.env.GUEST_LEGACY_MIGRATION_UNTIL; else process.env.GUEST_LEGACY_MIGRATION_UNTIL = deadline;
  }
});
