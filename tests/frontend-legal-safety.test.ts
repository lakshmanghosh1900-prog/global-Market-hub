import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { prisma } from "@/lib/db";
import { getProductsForBracket, getProductBySlug, getProductOffers, searchProductsWithMeta } from "@/lib/products";
import { mockFlipkartProducts } from "@/lib/mock-products";
import { legalValue, missingLegalFields, requiredLegalFields } from "@/lib/legal-readiness";
import { organizationJsonLd, safeJsonLd } from "@/lib/seo";
import { chatStorageAllowed, CONSENT_KEY, setStorageConsent } from "@/lib/storage-consent";

test("production catalog rejects fixture fallback on empty results and database failure", async () => {
  const originalEnv = process.env.NODE_ENV;
  const methods = { findMany: prisma.product.findMany, findFirst: prisma.product.findFirst, count: prisma.product.count, raw: prisma.$queryRaw };
  const queries: unknown[] = [];
  try {
    Object.assign(process.env, { NODE_ENV: "production" });
    prisma.$queryRaw = (async () => []) as typeof prisma.$queryRaw;
    prisma.product.findMany = (async (args: unknown) => { queries.push(args); return []; }) as typeof prisma.product.findMany;
    prisma.product.findFirst = (async (args: unknown) => { queries.push(args); return null; }) as unknown as typeof prisma.product.findFirst;
    prisma.product.count = (async (args: unknown) => { queries.push(args); return 0; }) as typeof prisma.product.count;
    assert.deepEqual(await getProductsForBracket("under-49"), []);
    assert.equal(await getProductBySlug(mockFlipkartProducts[0].slug), null);
    assert.equal((await searchProductsWithMeta("USB")).total, 0);
    assert.deepEqual(await getProductOffers(mockFlipkartProducts[0]), []);
    assert.ok(queries.length >= 4);
    assert.ok(queries.every((q) => (q as { where: { isFixture: boolean } }).where.isFixture === false));
    prisma.product.findMany = (async () => { throw new Error("Offline database fixture"); }) as typeof prisma.product.findMany;
    prisma.product.findFirst = (async () => { throw new Error("Offline database fixture"); }) as unknown as typeof prisma.product.findFirst;
    assert.deepEqual(await getProductsForBracket("under-49"), []);
    assert.equal(await getProductBySlug(mockFlipkartProducts[0].slug), null);
    assert.deepEqual((await searchProductsWithMeta("USB")).products, []);
    Object.assign(process.env, { NODE_ENV: "development" });
    assert.ok((await getProductsForBracket("under-49")).every((p) => p.isFixture));
  } finally {
    Object.assign(prisma.product, { findMany: methods.findMany, findFirst: methods.findFirst, count: methods.count });
    prisma.$queryRaw = methods.raw;
    if (originalEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV"); else Object.assign(process.env, { NODE_ENV: originalEnv });
  }
});

test("legal configuration detects placeholders and suppresses incomplete organization data", () => {
  const names = [...requiredLegalFields, "NEXT_PUBLIC_BASE_URL"];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    names.forEach((name) => delete process.env[name]);
    assert.equal(missingLegalFields().length, 4);
    assert.equal(organizationJsonLd(), null);
    for (const value of ["pending", "placeholder", "grievance@example.com", "   ", "<owner>"]) {
      process.env.GRIEVANCE_OFFICER_EMAIL = value;
      assert.equal(legalValue("GRIEVANCE_OFFICER_EMAIL"), null);
    }
    // Synthetic test configuration only: never written to runtime configuration.
    Object.assign(process.env, { LEGAL_ENTITY_NAME: "Test fixture entity", GRIEVANCE_OFFICER_NAME: "Test fixture officer", GRIEVANCE_OFFICER_EMAIL: "officer@fixture.test", BUSINESS_ADDRESS: "Test fixture address", NEXT_PUBLIC_BASE_URL: "https://fixture.test" });
    assert.deepEqual(missingLegalFields(), []);
    assert.equal(organizationJsonLd()?.legalName, "Test fixture entity");
    assert.equal(organizationJsonLd()?.address, "Test fixture address");
    assert.equal(safeJsonLd({ text: "</script>" }).includes("</script>"), false);
    delete process.env.BUSINESS_ADDRESS;
    assert.equal(organizationJsonLd(), null);
  } finally { names.forEach((name) => { if (original[name] === undefined) delete process.env[name]; else process.env[name] = original[name]; }); }
});

test("metadata and offer UI describe affiliate discovery and disclose validity", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.ok(layout.includes("Affiliate deals & curated discovery"));
  assert.ok(!/Freshly synced Flipkart|Flipkart finds under/.test(layout));
  const deals = readFileSync("app/[country]/deals/page.tsx", "utf8");
  assert.ok(deals.includes("Merchant: "));
  assert.ok(deals.includes("Expiry not supplied"));
  assert.ok(deals.includes("Offer window ends"));
  assert.ok(deals.includes("<AffiliateDisclosure />"));
  assert.ok(layout.includes("<ConsentBanner />"));
});

test("optional chat persistence defaults off and withdrawal deletes history", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  let notifications = 0;
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v), removeItem: (k: string) => values.delete(k) }, dispatchEvent: () => { notifications++; } } });
    assert.equal(chatStorageAllowed(), false);
    setStorageConsent(true);
    assert.equal(chatStorageAllowed(), true);
    values.set("gmh-chat-history-v1", "private test history");
    setStorageConsent(false);
    assert.equal(chatStorageAllowed(), false);
    assert.equal(values.has("gmh-chat-history-v1"), false);
    assert.equal(values.get(CONSENT_KEY), "declined");
    assert.equal(notifications, 2);
    Object.defineProperty(window, "localStorage", { get: () => { throw new Error("Storage denied"); } });
    assert.equal(chatStorageAllowed(), false);
    assert.doesNotThrow(() => setStorageConsent(false));
  } finally { if (original) Object.defineProperty(globalThis, "window", original); else Reflect.deleteProperty(globalThis, "window"); }
});
