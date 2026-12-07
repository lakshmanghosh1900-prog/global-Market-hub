import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { clickData } from "@/lib/attribution";
import { effectiveCommission, ingestConversion, money, parseConversion, validateTransition, verifyPostback } from "@/lib/reconciliation";
import { convertCuelinksLink, fetchCuelinksTransactions } from "@/lib/connectors/cuelinks";
const payload = { id: "order-1", sub_id: "click-1", sale_amount: "100.10", commission: "10.01", currency: "INR", status: "pending", updated_at: "2026-12-01T00:00:00Z" };
test("click identity is server minted, complete and unique", () => {
 const a = clickData({ merchant: "Merchant", targetHost: "clnk.in", campaignId: "42" });
 const b = clickData({ merchant: "Merchant", targetHost: "clnk.in" });
 assert.match(a.clickId, /^[0-9a-f-]{36}$/); assert.equal(a.subId, a.clickId); assert.ok(a.sessionId); assert.equal(a.campaignId, "42"); assert.notEqual(a.clickId, b.clickId);
});
test("Cuelinks conversion forwards subid and transactions forward incremental cursor", async () => {
 const key = process.env.CUELINKS_API_KEY;
 try {
 process.env.CUELINKS_API_KEY = "test-key";
 await convertCuelinksLink({ url: "https://merchant.test/item", subid: "click-1" }, async (_url, init) => {
  assert.equal(JSON.parse(String(init?.body)).subid, "click-1");
  return Response.json({ data: { tracking_url: "https://clnk.in/item", original_url: "https://merchant.test/item", affiliated: true, campaign: null } });
 });
 await fetchCuelinksTransactions(payload.updated_at, 2, async url => {
  const query = new URL(String(url)).searchParams;
  assert.equal(query.get("updated_since"), payload.updated_at); assert.equal(query.get("page"), "2");
  return Response.json({ data: [payload], meta: {} });
 });
 } finally { if (key === undefined) delete process.env.CUELINKS_API_KEY; else process.env.CUELINKS_API_KEY = key; }
});
test("HMAC requires exact raw payload and configured secret", () => {
 const secret = "x".repeat(40), raw = JSON.stringify(payload);
 const sig = createHmac("sha256", secret).update(raw).digest("hex");
 assert.equal(verifyPostback(raw, sig, secret), true);
 assert.equal(verifyPostback(raw + " ", sig, secret), false);
 assert.equal(verifyPostback(raw, null, secret), false);
 assert.equal(verifyPostback(raw, "0".repeat(64), secret), false);
 assert.equal(verifyPostback(raw, sig, ""), false);
});
test("financial precision, currency, monotonic status and terminal reversal guardrails", () => {
 const base = parseConversion(payload);
 assert.equal(money("0.10").plus(money("0.20")).toFixed(2), "0.30");
 for (const value of [0.1, "-1", "1.001", "NaN", "10000000000.00"]) assert.throws(() => money(value));
 assert.throws(() => validateTransition(base, { ...base, currency: "USD" }), /Currency/);
 validateTransition(base, { ...base, status: "paid" });
 assert.throws(() => validateTransition({ ...base, status: "paid" }, base), /transition/);
 assert.throws(() => validateTransition(base, { ...base, eventTimestamp: new Date(0) }), /Stale/);
 for (const status of ["rejected", "reversed"] as const) {
  validateTransition(base, { ...base, status });
  assert.equal(effectiveCommission(status, base.commission).toFixed(2), "0.00");
  assert.throws(() => validateTransition({ ...base, status }, base));
 }
 assert.throws(() => parseConversion({ ...payload, status: "unknown" }));
});
test("ingestion replay does not double count; missing sub_id remains unattributed", async () => {
 const events = new Map<string, object>();
 let transaction: Record<string, unknown> | null = null;
 let ledger: Record<string, unknown> | null = null;
 let ledgerWrites = 0;
 const db = {
  postbackEvent: {
   findUnique: async ({ where }: { where: { idempotencyKey: string } }) => events.get(where.idempotencyKey) ?? null,
   create: async ({ data }: { data: { idempotencyKey: string } }) => { events.set(data.idempotencyKey, data); return data; },
   update: async () => ({}),
  },
  clickEvent: { findUnique: async () => ({ clickId: "click-1" }) },
  merchantTransaction: {
   findUnique: async () => transaction,
   upsert: async ({ create, update }: { create: object; update: object }) => { transaction = { id: "tx-1", ...(transaction ? { ...transaction, ...update } : create) }; return transaction; },
  },
  commission: { upsert: async ({ create, update }: { create: object; update: object }) => { ledgerWrites++; ledger = ledger ? { ...ledger, ...update } : { ...create }; return ledger; } },
 } as unknown as Prisma.TransactionClient;
 assert.deepEqual(await ingestConversion(db, payload), { duplicate: false });
 assert.deepEqual(await ingestConversion(db, payload), { duplicate: true });
 assert.equal(ledgerWrites, 1);
 await ingestConversion(db, { ...payload, status: "reversed", updated_at: "2026-12-02T00:00:00Z" });
 assert.equal(String((ledger as unknown as { amount: Prisma.Decimal }).amount), "0");
 transaction = null; ledger = null;
 await ingestConversion(db, { ...payload, id: "unattributed", sub_id: undefined });
 assert.equal((transaction as unknown as { clickId: string | null }).clickId, null);
});
