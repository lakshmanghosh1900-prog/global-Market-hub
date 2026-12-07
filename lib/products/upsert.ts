import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAllowedAffiliateUrl } from "@/lib/redirect";

export type SyncProduct = {
  sku: string;
  slug: string;
  title: string;
  price: number;
  mrp: number | null;
  brand: string | null;
  image: string | null;
  gallery: string[];
  description: string | null;
  gtin: string | null;
  affiliateUrl: string;
  merchant: string;
  inStock: boolean;
  category: string;
  isFixture?: boolean;
};

const OOS_RETENTION_DAYS = 7;
const DELIST_AFTER_MISSING_RUNS = 3;

export const normalizedTitle = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const titleSimilarity = (left: string, right: string) => {
  const a = normalizedTitle(left);
  const b = normalizedTitle(right);
  if (a === b) return 1;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= b.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(previous[column] + 1, previous[column - 1] + 1, diagonal + (a[row - 1] === b[column - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return 1 - previous[b.length] / Math.max(a.length, b.length, 1);
};

export const isPastOosRetention = (oosSince: Date | null, now: Date) =>
  Boolean(
    oosSince &&
      now.getTime() - oosSince.getTime() >=
        OOS_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );

export const shouldDelistMissingRuns = (missingRuns: number) => missingRuns >= DELIST_AFTER_MISSING_RUNS;

/**
 * Persist one feed run and apply the shared stock/delist policy.
 *
 * - OOS products remain in the database for seven days, then are delisted.
 * - Products absent from three consecutive runs are delisted.
 * - A product seen again is restored and its missing-run counter is reset.
 */
export async function sharedUpsert(
  products: SyncProduct[],
  { source, completeSnapshot = false }: { source: string; completeSnapshot?: boolean },
  db: PrismaClient = prisma,
) {
  if (products.length === 0) {
    throw new Error("Refusing to apply an empty catalog sync");
  }
  if (products.some((product) => !isAllowedAffiliateUrl(product.affiliateUrl))) {
    throw new Error("Refusing catalog sync with an invalid merchant destination");
  }

  if (completeSnapshot && new Set(products.map(p => p.merchant)).size !== 1) throw new Error("Complete snapshot must contain one merchant");
  const validMoney = (value: number) => Number.isFinite(value) && value >= 0 && value <= 99_999_999.99 && new Prisma.Decimal(value).decimalPlaces() <= 2;
  if (products.some(p => !validMoney(p.price) || (p.mrp !== null && !validMoney(p.mrp)))) throw new Error("Invalid catalog price");
  const now = new Date();
  const seenSkus = new Set<string>();

  for (let offset = 0; offset < products.length; offset += 100) {
   await db.$transaction(async tx => {
    for (const product of products.slice(offset, offset + 100)) {
    seenSkus.add(product.sku);
    let existing = await tx.product.findUnique({
      where: {
        merchant_sku: {
          merchant: product.merchant,
          sku: product.sku,
        },
      },
    });

    if (!existing && product.gtin) {
      existing = await tx.product.findFirst({
        where: { merchant: product.merchant, gtin: product.gtin },
      });
    }

    let duplicateReview = existing?.duplicateReview ?? false;
    if (!existing) {
      const titleCandidates = await tx.product.findMany({
        where: { category: product.category },
        take: 100,
      });
      const titleMatch = titleCandidates.find((candidate) =>
        (!product.brand || !candidate.brand || normalizedTitle(product.brand) === normalizedTitle(candidate.brand)) &&
        titleSimilarity(product.title, candidate.title) >= 0.9,
      ) ?? null;

      if (titleMatch) {
        duplicateReview = true;
        await tx.product.update({ where: { id: titleMatch.id }, data: { duplicateReview: true } });
      }
    }
    if (existing) seenSkus.add(existing.sku);

    const oosSince = product.inStock
      ? null
      : existing?.oosSince ?? now;
    const isDelisted = product.inStock
      ? false
      : existing?.isDelisted || isPastOosRetention(oosSince, now);

    const data = {
        ...product,
        source,
        isFixture: product.isFixture ?? false,
        oosSince,
        isDelisted,
        duplicateReview,
        missingRuns: 0,
        lastSync: now,
      };

    const saved = existing
      ? await tx.product.update({ where: { id: existing.id }, data })
      : await tx.product.create({ data });
    if (!existing || !new Prisma.Decimal(existing.price).equals(product.price)
      || (existing.mrp === null) !== (product.mrp === null)
      || (existing.mrp !== null && product.mrp !== null && !new Prisma.Decimal(existing.mrp).equals(product.mrp))
      || existing.inStock !== product.inStock) {
      await tx.priceHistory.create({ data: { productId: saved.id, price: new Prisma.Decimal(product.price), mrp: product.mrp === null ? null : new Prisma.Decimal(product.mrp), inStock: product.inStock, currency: "INR", recordedAt: now } });
    }
    }
   }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  // Missing records are evidence only when the caller proves a complete snapshot.
  if (!completeSnapshot) return { upserted: products.length, missingChecked: 0 };

  return db.$transaction(async tx => {
  const existingProducts = await tx.product.findMany({
    where: { merchant: products[0]?.merchant ?? "Flipkart", source },
    select: { id: true, sku: true, missingRuns: true, oosSince: true, price: true, mrp: true, inStock: true },
  });

  for (const product of existingProducts) {
    if (seenSkus.has(product.sku)) {
      continue;
    }

    if (product.inStock) await tx.priceHistory.create({ data: { productId: product.id, price: product.price, mrp: product.mrp, inStock: false, currency: "INR", recordedAt: now } });
    const missingRuns = product.missingRuns + 1;
    const oosSince = product.oosSince ?? now;
    await tx.product.update({
      where: { id: product.id },
      data: {
        missingRuns,
        inStock: false,
        oosSince,
        isDelisted: shouldDelistMissingRuns(missingRuns) || isPastOosRetention(oosSince, now),
      },
    });
  }

  return {
    upserted: products.length,
    missingChecked: existingProducts.filter((product) => !seenSkus.has(product.sku)).length,
  };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
