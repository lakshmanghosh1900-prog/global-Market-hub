import assert from "node:assert/strict";
import test from "node:test";
import { adminCookieHeader, isAdminRequest } from "@/lib/admin";

test("admin writes require same origin and reject cross-site fetch metadata", () => {
  const original = process.env.ADMIN_SECRET;
  try {
    process.env.ADMIN_SECRET = "x".repeat(40);
    const cookie = adminCookieHeader().split(";")[0];
    const request = (headers: Record<string, string>) => new Request("https://example.test/admin", {
      method: "POST", headers: { cookie, ...headers },
    });
    assert.equal(isAdminRequest(request({ origin: "https://example.test", "sec-fetch-site": "same-origin" })), true);
    assert.equal(isAdminRequest(request({ origin: "https://example.test", "sec-fetch-site": "cross-site" })), false);
    assert.equal(isAdminRequest(request({})), false);
  } finally {
    if (original === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = original;
  }
});
