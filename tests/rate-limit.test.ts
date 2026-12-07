import assert from "node:assert/strict";
import test from "node:test";
import { SlidingWindowLimiter, rateLimit } from "@/lib/rate-limit";
test("sliding window expires hits and bounds keys without evicting active protection", () => {
 const limiter = new SlidingWindowLimiter(2, 1000, 1);
 assert.equal(limiter.check("a", 0).allowed, true);
 assert.equal(limiter.check("a", 500).allowed, true);
 assert.deepEqual(limiter.check("a", 600), { allowed: false, retryAfter: 1 });
 assert.equal(limiter.check("b", 600).allowed, false);
 assert.equal(limiter.check("a", 1000).allowed, true);
 assert.equal(limiter.check("b", 2000).allowed, true);
});
test("HTTP enforcement returns 429 and Retry-After despite spoofed forwarding headers", () => {
 for (let i=0; i<60; i++) assert.equal(rateLimit(new Request("https://example.test/test-rate", { headers: { "x-forwarded-for": String(i) } })), null);
 const response = rateLimit(new Request("https://example.test/test-rate"))!;
 assert.equal(response.status, 429);
 assert.ok(Number(response.headers.get("retry-after")) > 0);
});
