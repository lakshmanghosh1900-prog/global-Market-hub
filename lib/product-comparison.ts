import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAllowedAffiliateUrl } from "@/lib/redirect";
import { offerIsFresh } from "@/lib/offer-availability";

export async function compareProducts(ids: string[], db: PrismaClient = prisma) {
 if (!ids.length || ids.length > 10 || ids.some(id => !/^[A-Za-z0-9_-]{1,128}$/.test(id))) throw new Error("Invalid comparison identifiers");
 const products = await db.product.findMany({where: {id: {in: Array.from(new Set(ids))}, isFixture: false}, select: {
  id:true, title:true, merchant:true, price:true, mrp:true, inStock:true, isDelisted:true, affiliateUrl:true, lastSync:true,
  priceHistory: {orderBy: [{recordedAt:"desc"},{id:"desc"}], take:30, select:{price:true,mrp:true,currency:true,inStock:true,recordedAt:true}}
 }});
 return products.map(p => ({id:p.id,title:p.title,merchant:p.merchant,price:p.price.toFixed(2),mrp:p.mrp?.toFixed(2) ?? null,
  discountPercent:p.mrp?.greaterThan(0) && p.mrp.greaterThan(p.price) ? p.mrp.minus(p.price).div(p.mrp).mul(100).toFixed(2, Prisma.Decimal.ROUND_DOWN) : "0.00",
  inStock:p.inStock, available:p.inStock && !p.isDelisted && offerIsFresh(p.lastSync) && isAllowedAffiliateUrl(p.affiliateUrl),
  lastVerifiedAt:p.lastSync.toISOString(), history:p.priceHistory.map(h=>({price:h.price.toFixed(2),mrp:h.mrp?.toFixed(2) ?? null,currency:h.currency,inStock:h.inStock,recordedAt:h.recordedAt.toISOString()}))}));
}
