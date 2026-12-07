import assert from "node:assert/strict";
import test from "node:test";
import { addFlipkartAffiliateId, addMerchantAffiliateTracking, AMAZON_ASSOCIATE_TAG } from "@/lib/affiliate";
import { extractProducts, isAllowedFlipkartFeedUrl, listFlipkartFeeds, syncFlipkart, fetchFlipkartPages } from "@/lib/connectors/flipkart";
import { createSignedRedirect, isAllowedAffiliateUrl, isValidSignature, signatureFor, trackedMerchantUrl } from "@/lib/redirect";
import { GET as outboundRedirect } from "@/app/out/route";
import { isPastOosRetention, normalizedTitle, sharedUpsert, shouldDelistMissingRuns, titleSimilarity } from "@/lib/products/upsert";

process.env.HMAC_SECRET = "unit-test-hmac-secret";

test("affiliate tracking is added without dropping existing query parameters", () => {
  const trackedUrl = addFlipkartAffiliateId(
    "https://www.flipkart.com/item?pid=ABC123",
    "sprint1",
  );

  assert.equal(
    trackedUrl,
    "https://www.flipkart.com/item?pid=ABC123&affid=sprint1",
  );
});

test("every Amazon decorator call enforces the production Associates tag", () => {
  const withoutQuery = addMerchantAffiliateTracking("https://www.amazon.in/dp/B000TEST", "Amazon-curated");
  const withQuery = addMerchantAffiliateTracking("https://www.amazon.in/dp/B000TEST?ref_=nav&tag=wrong-20", "unknown-merchant");

  assert.equal(new URL(withoutQuery).searchParams.get("tag"), AMAZON_ASSOCIATE_TAG);
  assert.equal(new URL(withQuery).searchParams.get("tag"), AMAZON_ASSOCIATE_TAG);
  assert.equal(new URL(trackedMerchantUrl("https://www.amazon.in/dp/B000TEST?psc=1")).searchParams.get("tag"), AMAZON_ASSOCIATE_TAG);
});

test("the /out handler requires an authoritative product identifier", async () => {
  const target = "https://www.amazon.in/dp/B000TEST?ref_=nav&psc=1";
  const signedPath = createSignedRedirect(target);
  const response = await outboundRedirect(new Request(`https://global-market-hub.test${signedPath}`));
  assert.equal(response.status, 401);
});

test("Flipkart feed URLs are restricted before credentialed fetching", () => {
  process.env.FLIPKART_FEED_ALLOWED_HOSTS = "affiliate-api.flipkart.net,affiliate.flipkart.net";
  assert.equal(isAllowedFlipkartFeedUrl("https://affiliate-api.flipkart.net/feed/catalog"), true);
  assert.equal(isAllowedFlipkartFeedUrl("http://affiliate-api.flipkart.net/feed/catalog"), false);
  assert.equal(isAllowedFlipkartFeedUrl("https://localhost:5432/feed"), false);
  assert.equal(isAllowedFlipkartFeedUrl("https://evil.example/feed"), false);
});

test("affiliate redirect tokens are signed and restricted to approved merchant hosts", () => {
  const url = "https://www.flipkart.com/item?pid=ABC123";
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signatureFor(timestamp, url);

  assert.equal(isAllowedAffiliateUrl(url), true);
  assert.equal(isValidSignature(timestamp, url, signature), true);
  assert.equal(isValidSignature(timestamp - 601, url, signatureFor(timestamp - 601, url)), false);
  assert.equal(isAllowedAffiliateUrl("https://flipkart.com.evil.example/item"), false);
  assert.equal(isAllowedAffiliateUrl("http://www.flipkart.com/item"), false);
  assert.equal(isAllowedAffiliateUrl("https://fkrt.clnk.in/abc"), true);
  assert.equal(isAllowedAffiliateUrl("https://www.flipkart.com/"), false);
});

test("shared upsert policies cover OOS retention and three-run delisting", () => {
  const now = new Date("2026-10-16T00:00:00.000Z");
  assert.equal(isPastOosRetention(new Date("2026-10-09T00:00:00.000Z"), now), true);
  assert.equal(isPastOosRetention(new Date("2026-10-10T00:00:00.000Z"), now), false);
  assert.equal(shouldDelistMissingRuns(2), false);
  assert.equal(shouldDelistMissingRuns(3), true);
});

test("title dedup normalizes brand-style feed titles", () => {
  assert.equal(normalizedTitle("Flipkart SmartBuy — USB Cable"), "flipkart smartbuy usb cable");
  assert.equal(titleSimilarity("USB Cable 1m", "USB Cable 1 m") >= 0.9, true);
});

test("empty syncs are rejected before missing-run delisting can run", async () => {
  await assert.rejects(() => sharedUpsert([], { source: "flipkart" }), /empty catalog sync/);
});

const feedUrl = "https://affiliate-api.flipkart.net/feed/page1";
const discovery = () => ({ apiGroups: { affiliate: { apiListings: { mobiles: { availableVariants: { "v1.1.0": { get: feedUrl, deltaGet: feedUrl + "?delta=1" } } } } } } });
const officialProduct = (id: string) => ({ productBaseInfoV1: { productId: id, title: "Phone " + id, productBrand: "Fixture", flipkartSellingPrice: { amount: 99.50 }, flipkartSpecialPrice: { amount: 90 }, maximumRetailPrice: { amount: 120 }, imageUrls: { "400x400": "http://images.test/phone.jpg" }, categoryPath: "Mobiles & Accessories", productDescription: "Fixture description", inStock: true, productUrl: "https://www.flipkart.com/phone?pid=" + id } });
function setup() {
 process.env.FLIPKART_AFFILIATE_ID = "fixture-affiliate";
 process.env.FLIPKART_AFFILIATE_TOKEN = "fixture-token";
 delete process.env.FLIPKART_API_BASE;
 delete process.env.FLIPKART_FEED_MODE;
 delete process.env.FLIPKART_FEED_MAX_PAGES;
 process.env.FLIPKART_FEED_ALLOWED_HOSTS = "affiliate-api.flipkart.net,affiliate.flipkart.net";
}
test("official v1.1.0 discovery, nextUrl mapping and fresh discovery per run", async () => {
 setup(); let discoveryCalls = 0, writes = 0;
 const fetcher: typeof fetch = async (input, init) => {
  const url = String(input); const headers = new Headers(init?.headers);
  assert.equal(headers.get("Fk-Affiliate-Id"), "fixture-affiliate");
  assert.equal(headers.get("Fk-Affiliate-Token"), "fixture-token");
  assert.equal(init?.redirect, "error"); assert.equal(init?.cache, "no-store");
  if (url.endsWith("fixture-affiliate.json")) { discoveryCalls++; assert.equal(url, "https://affiliate-api.flipkart.net/affiliate/api/fixture-affiliate.json"); return Response.json(discovery()); }
  return Response.json({ productInfoList: [officialProduct(url.endsWith("page1") ? "A" : "B")], nextUrl: url.endsWith("page1") ? feedUrl.replace("page1", "page2") : null });
 };
 const persist: typeof sharedUpsert = async (products, options) => {
  writes++; assert.equal(products.length, 2); assert.equal(options.completeSnapshot, false);
  const p = products[0]; assert.equal(p.sku, "A"); assert.equal(p.price, 99.5); assert.equal(p.mrp, 120); assert.equal(p.brand, "Fixture"); assert.equal(p.category, "mobiles"); assert.equal(p.description, "Fixture description"); assert.equal(p.inStock, true); assert.equal(p.image, "https://images.test/phone.jpg"); assert.equal(new URL(p.affiliateUrl).searchParams.get("affid"), "fixture-affiliate"); assert.equal(p.isFixture, false);
  return { upserted: products.length, missingChecked: 0 };
 };
 await syncFlipkart(fetcher, "", persist); await syncFlipkart(fetcher, "", persist);
 assert.equal(discoveryCalls, 2); assert.equal(writes, 2);
 assert.deepEqual(await listFlipkartFeeds(fetcher, true), [feedUrl + "?delta=1"]);
});
test("special price fallback, categoryPaths, dl host and existing affid preserved", () => {
 setup(); const item = officialProduct("A");
 const row = item.productBaseInfoV1 as Record<string, unknown>;
 delete row.flipkartSellingPrice; delete row.categoryPath; row.categoryPaths = ["Mobiles"];
 row.productUrl = "https://dl.flipkart.com/phone?affid=original&pid=A";
 const p = extractProducts({ productInfoList: [item] })[0];
 assert.equal(p.price, 90); assert.equal(p.category, "mobiles"); assert.equal(new URL(p.affiliateUrl).searchParams.get("affid"), "original");
});
test("upstream 401/403/429/500 failures never reach catalog persistence", async () => {
 setup(); let writes = 0;
 for (const status of [401, 403, 429, 500]) {
  await assert.rejects(() => syncFlipkart(async input => String(input).endsWith(".json") ? Response.json(discovery()) : new Response("", { status }), "", async () => { writes++; return { upserted: 0, missingChecked: 0 }; }), new RegExp(String(status)));
 }
 assert.equal(writes, 0);
});
test("empty, malformed JSON, malformed product and malicious next host never persist", async () => {
 setup(); let writes = 0;
 for (const response of [() => Response.json({ productInfoList: [] }), () => new Response("{bad"), () => Response.json({ products: [] }), () => Response.json({ productInfoList: [officialProduct("A")], nextUrl: "https://evil.test/page" })]) {
  await assert.rejects(() => syncFlipkart(async input => String(input).endsWith(".json") ? Response.json(discovery()) : response(), "", async () => { writes++; return { upserted: 0, missingChecked: 0 }; }));
 }
 assert.equal(writes, 0);
});
test("discovery host, product host, unsafe image and pagination cycle/limit rejected", async () => {
 setup();
 const d = discovery(); d.apiGroups.affiliate.apiListings.mobiles.availableVariants["v1.1.0"].get = "https://evil.test/feed";
 await assert.rejects(() => listFlipkartFeeds(async () => Response.json(d)), /unapproved/);
 for (const url of ["https://www.flipkart.com.evil.test/item", "https://evil.flipkart.com/item", "https://user:pass@www.flipkart.com/item", "http://www.flipkart.com/item"]) {
  const item = officialProduct("A"); item.productBaseInfoV1.productUrl = url; assert.throws(() => extractProducts({ productInfoList: [item] }));
 }
 const item = officialProduct("A"); item.productBaseInfoV1.imageUrls["400x400"] = "javascript:alert(1)"; assert.throws(() => extractProducts({ productInfoList: [item] }));
 await assert.rejects(() => fetchFlipkartPages([feedUrl], async () => Response.json({ productInfoList: [officialProduct("A")], nextUrl: feedUrl })), /cycle/);
 process.env.FLIPKART_FEED_MAX_PAGES = "1";
 await assert.rejects(() => fetchFlipkartPages([feedUrl], async () => Response.json({ productInfoList: [officialProduct("A")], nextUrl: feedUrl + "?page=2" })), /limit/);
 delete process.env.FLIPKART_FEED_MAX_PAGES;
});

test("malformed items do not discard valid official products", () => {
 setup();
 const products = extractProducts({ productInfoList: [null, {}, {productBaseInfoV1: null}, officialProduct("VALID")] });
 assert.equal(products.length, 1); assert.equal(products[0].sku, "VALID");
 assert.deepEqual(extractProducts({productInfoList: [null, {}]}), []);
});
