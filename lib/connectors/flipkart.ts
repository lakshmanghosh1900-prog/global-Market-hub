import { flipkartAffiliateId, flipkartAffiliateToken, flipkartApiBase, hasFlipkartCredentials } from "@/lib/config";
import { sharedUpsert, type SyncProduct } from "@/lib/products/upsert";
import categoryMap from "@/data/category_map.json";
import { taxonomy } from "@/data/catalog";

const FLIPKART_MERCHANT = "Flipkart";
export const FLIPKART_FEED_EXPIRY_HOURS = 10;

type JsonRecord = Record<string, unknown>;
type FetchLike = typeof fetch;
const FETCH_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;
const validTaxonomy = new Set(taxonomy.map((term) => term.slug));

export const isAllowedFlipkartFeedUrl = (value: string) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const hosts = (process.env.FLIPKART_FEED_ALLOWED_HOSTS ?? "affiliate-api.flipkart.net,affiliate.flipkart.net")
      .split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
    return hosts.some((host) => url.hostname.toLowerCase() === host);
  } catch {
    return false;
  }
};

const flipkartHeaders = () => ({
  Accept: "application/json",
  "Fk-Affiliate-Id": flipkartAffiliateId() ?? "",
  "Fk-Affiliate-Token": flipkartAffiliateToken() ?? "",
});

function record(value: unknown): JsonRecord {
 if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Malformed Flipkart object");
 return value as JsonRecord;
}
async function fetchJson(url: string, init: RequestInit, fetcher: FetchLike): Promise<unknown> {
 if (!isAllowedFlipkartFeedUrl(url)) throw new Error("Unapproved Flipkart feed host");
 for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
   const response = await fetcher(url, { ...init, redirect: "error", cache: "no-store", signal: controller.signal });
   if (!response.ok) {
    if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) continue;
    throw new Error(`Flipkart request failed with HTTP ${response.status}`);
   }
   return await response.json();
  } finally { clearTimeout(timeout); }
 }
 throw new Error("Flipkart fetch failed");
}
/** Discover fresh v1.1.0 URLs on every run; never persist expiring feed URLs. */
export async function listFlipkartFeeds(fetcher: FetchLike = fetch, delta = false) {
 if (!hasFlipkartCredentials()) throw new Error("Flipkart credentials are not configured");
 const base = flipkartApiBase().replace(/\/$/, "");
 const body = record(await fetchJson(`${base}/affiliate/api/${encodeURIComponent(flipkartAffiliateId()!)}.json`, { headers: flipkartHeaders() }, fetcher));
 const listings = record(record(record(body.apiGroups).affiliate).apiListings);
 const urls = Object.values(listings).map(value => {
  const variants = record(record(value).availableVariants);
  const variant = record(variants["v1.1.0"]);
  const url = variant[delta ? "deltaGet" : "get"];
  if (typeof url !== "string" || !isAllowedFlipkartFeedUrl(url)) throw new Error("Missing or unapproved v1.1.0 feed URL");
  return url;
 });
 if (!urls.length) throw new Error("Empty Flipkart discovery; sync not applied");
 return Array.from(new Set(urls));
}
export async function fetchFlipkartPages(urls: string[], fetcher: FetchLike = fetch) {
 const products: SyncProduct[] = [];
 const visited = new Set<string>();
 const limit = Number(process.env.FLIPKART_FEED_MAX_PAGES ?? 100);
 if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error("Invalid feed page limit");
 for (const first of urls) {
  let url: string | null = first;
  let pages = 0;
  while (url) {
   if (++pages > limit || visited.has(url)) throw new Error("Flipkart pagination limit or cycle");
   visited.add(url);
   const body = record(await fetchJson(url, { headers: flipkartHeaders() }, fetcher));
   const page = extractProducts(body);
   if (!page.length) throw new Error("Empty Flipkart feed; sync not applied");
   products.push(...page);
   if (body.nextUrl != null && typeof body.nextUrl !== "string") throw new Error("Malformed nextUrl");
   url = body.nextUrl ? String(body.nextUrl) : null;
  }
 }
 return products;
}
export async function fetchFlipkartProduct(_productId: string, _fetcher: FetchLike = fetch): Promise<SyncProduct[]> {
 throw new Error("Product lookup is outside the v1.1.0 feed contract");
}
export async function fetchFlipkartChanges(_since = "", fetcher: FetchLike = fetch) {
 return fetchFlipkartPages(await listFlipkartFeeds(fetcher, true), fetcher);
}
const firstString = (row: JsonRecord, keys: string[]) => {
 for (const key of keys) if (typeof row[key] === "string" && row[key]) return row[key] as string;
 return null;
};
const slugify = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const categoryKey = (value: string) => value
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[>/|]+/g, " ")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const mapCategory = (value: string | null, price: number) => {
  const key = value ? categoryKey(value) : "";
  const direct = categoryMap[key as keyof typeof categoryMap];
  if (direct && validTaxonomy.has(direct)) return direct;

  const segments = key.split("-").filter(Boolean);
  const keywordMap: Array<[string[], string]> = [
    [["mobile", "smartphone", "tablet"], "mobiles"],
    [["laptop", "computer", "notebook"], "computers"],
    [["headphone", "earphone", "speaker", "audio"], "audio"],
    [["television", "tv"], "televisions"],
    [["camera"], "cameras"],
    [["watch", "wearable"], "wearables"],
    [["men", "mens"], "mens-fashion"],
    [["women", "womens", "ladies"], "womens-fashion"],
    [["shoe", "footwear", "sandal"], "footwear"],
    [["beauty", "cosmetic", "makeup"], "beauty"],
    [["kitchen", "cookware"], "kitchen"],
    [["home", "furniture", "decor"], "home"],
    [["grocery", "food", "snack"], "grocery"],
    [["toy", "toys", "game"], "toys"],
    [["book"], "books"],
    [["sport", "fitness", "gym"], "sports"],
  ];
  const keywordMatch = keywordMap.find(([words]) => words.some((word) => segments.includes(word)));
  if (keywordMatch) return keywordMatch[1];

  // Price brackets are calculated by listing filters. A missing source
  // category must not turn a cheap product into a fake taxonomy category.
  return "electronics";
};

function productUrl(value: unknown) {
 if (typeof value !== "string") throw new Error("Missing product URL");
 const url = new URL(value);
 if (url.protocol !== "https:" || url.username || url.password || url.port || !["www.flipkart.com", "dl.flipkart.com", "flipkart.com"].includes(url.hostname) || url.pathname === "/") throw new Error("Unapproved product host");
 if (!url.searchParams.has("affid")) url.searchParams.set("affid", flipkartAffiliateId() ?? "");
 return url.toString();
}
function amount(value: unknown): number | null {
 if (value == null) return null;
 const v = record(value).amount;
 if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error("Invalid Flipkart amount");
 return v;
}
export function extractProducts(body: unknown): SyncProduct[] {
 const rows = record(body).productInfoList;
 if (!Array.isArray(rows)) throw new Error("Malformed productInfoList");
 return rows.flatMap(item => {
  try {
  const row = record(record(item).productBaseInfoV1);
  const sku = firstString(row, ["productId"]), title = firstString(row, ["title"]);
  const price = amount(row.flipkartSellingPrice) ?? amount(row.flipkartSpecialPrice);
  if (!sku || !title || price === null || typeof row.inStock !== "boolean") throw new Error("Malformed Flipkart product");
  const images = record(row.imageUrls);
  let image: string | null = null;
  if (images["400x400"] != null) {
   if (typeof images["400x400"] !== "string") throw new Error("Invalid product image");
   const url = new URL(images["400x400"].replace(/^http:\/\//i, "https://"));
   if (url.protocol !== "https:" || url.username || url.password) throw new Error("Non-HTTPS image rejected");
   image = url.toString();
  }
  const sourceCategory = typeof row.categoryPath === "string" ? row.categoryPath : Array.isArray(row.categoryPaths) ? row.categoryPaths.filter(x => typeof x === "string").join(" > ") : null;
  return [{ sku, slug: slugify(`${title}-${sku}`), title, price, mrp: amount(row.maximumRetailPrice), brand: firstString(row, ["productBrand"]), image, gallery: image ? [image] : [], description: firstString(row, ["productDescription"]), gtin: null, affiliateUrl: productUrl(row.productUrl), merchant: FLIPKART_MERCHANT, inStock: row.inStock, category: mapCategory(sourceCategory, price), isFixture: false }];
  } catch (error) {
   if (error instanceof Error && /Unapproved|Non-HTTPS/.test(error.message)) throw error;
   return [];
  }
 });
}
export async function syncFlipkart(fetcher: FetchLike = fetch, _since = "", persist: typeof sharedUpsert = sharedUpsert) {
 const feedFetchedAt = new Date();
 const mode = process.env.FLIPKART_FEED_MODE ?? "full";
 if (!["full", "delta"].includes(mode)) throw new Error("Invalid feed mode");
 const feeds = await listFlipkartFeeds(fetcher, mode === "delta");
 const products = await fetchFlipkartPages(feeds, fetcher);
 if (!products.length) throw new Error("Empty Flipkart feed; sync not applied");
 const unique = Array.from(new Map(products.map(p => [p.sku, p])).values());
 const result = await persist(unique, { source: "flipkart", completeSnapshot: false });
 return { ...result, mode: "real" as const, feedCount: feeds.length, parsedCount: unique.length, feedFetchedAt, expiredFeeds: 0, cursor: new Date().toISOString() };
}
