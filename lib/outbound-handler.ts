import { rateLimit } from "@/lib/rate-limit";
import { offerIsFresh } from "@/lib/offer-availability";
import { getCountry } from "@/lib/countries";
import { canQueryIndiaInventory } from "@/lib/currency";
import { getCommerceIdentity, setGuestCookie } from "@/lib/commerce-auth";
import { clickData } from "@/lib/attribution";
import { convertCuelinksLink } from "@/lib/connectors/cuelinks";
import { NextResponse } from "next/server";
import { merchantFromHost } from "@/lib/affiliate";
import { hasRedirectSecret, isAllowedAffiliateUrl, isValidSignature, trackedMerchantUrl } from "@/lib/redirect";
import { isCuelinksTrackingUrl } from "@/lib/connectors/cuelinks";
import { prisma } from "@/lib/db";

export function createOutboundHandler(deps = { db: prisma, identity: getCommerceIdentity, convert: convertCuelinksLink, cookie: setGuestCookie }) {
return async function outbound(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  if (/bot|crawler|spider|headless/i.test(request.headers.get("user-agent") ?? "")) return Response.json({ error: "Automated clicks blocked" }, { status: 403 });
  const country = new URL(request.url).searchParams.get("country") ?? "in";
  if (!getCountry(country)) return Response.json({ error: "Unknown market" }, { status: 404 });
  if (!getCountry(country)?.active || !canQueryIndiaInventory(country)) return Response.json({ error: "No verified local inventory" }, { status: 409 });

  const requestUrl = new URL(request.url);
  const target = requestUrl.searchParams.get("url");
  const timestamp = Number(requestUrl.searchParams.get("ts"));
  const signature = requestUrl.searchParams.get("sig");
  const productId = requestUrl.searchParams.get("pid") ?? undefined;

  if (!target || !signature || !productId || !Number.isFinite(timestamp)) {
    return NextResponse.json({ error: "Missing redirect token" }, { status: 401 });
  }

  if (!/^[A-Za-z0-9_-]{1,128}$/.test(productId)) return Response.json({ error: "Invalid product identifier" }, { status: 400 });
  if (!hasRedirectSecret()) {
    return NextResponse.json({ error: "Secure seller redirects are not configured" }, { status: 503 });
  }

  let validSignature = false;
  try {
    validSignature = isValidSignature(timestamp, target, signature, productId);
  } catch {
    return NextResponse.json({ error: "Secure seller redirects are not configured" }, { status: 503 });
  }
  if (!isAllowedAffiliateUrl(target) || !validSignature) {
    return NextResponse.json({ error: "Invalid or expired redirect token" }, { status: 403 });
  }

  const targetUrl = new URL(target);
  const merchant = merchantFromHost(targetUrl.hostname);
  if (!merchant) return NextResponse.json({ error: "Unsupported seller" }, { status: 403 });

  let product;
  try {
    product = await deps.db.product.findFirst({
      where: { id: productId, isDelisted: false, inStock: true },
      select: { id: true, affiliateUrl: true, merchant: true, isFixture: true, affiliateCampaignId: true, affiliateNetwork: true, lastSync: true, inStock: true, isDelisted: true },
    });
  } catch {
    return NextResponse.json({ error: "Seller offers are temporarily unavailable" }, { status: 503 });
  }
  const destinationMatches = product?.affiliateNetwork === "cuelinks"
    ? isCuelinksTrackingUrl(target)
    : product?.affiliateUrl === target;
  if (!product || !product.inStock || product.isDelisted || !offerIsFresh(product.lastSync) || product.isFixture || product.merchant !== merchant || !destinationMatches) {
    return NextResponse.json({ error: "Seller destination does not match the live product offer" }, { status: 403 });
  }

  try {
    const identity = await deps.identity();
    const data = clickData({ sessionId: identity.sessionId, merchant, targetHost: targetUrl.hostname, productId: product.id, campaignId: product.affiliateCampaignId?.toString() });
    const converted = product.affiliateNetwork === "cuelinks" ? await deps.convert({ url: product.affiliateUrl, subid: data.subId }) : null;
    if (converted && !converted.affiliated) throw new Error("Attribution unavailable");
    const destination = converted ? converted.tracking_url : trackedMerchantUrl(target);
    if (product.affiliateNetwork === "cuelinks" && !isCuelinksTrackingUrl(destination)) throw new Error("Invalid attribution destination");
    const attributed = new URL(destination);
    if (!isAllowedAffiliateUrl(destination)) throw new Error("Invalid destination");
    if (merchant === "Flipkart") attributed.searchParams.set("affExtParam1", data.clickId);
    if (merchant === "Amazon-curated") attributed.searchParams.set("ascsubtag", data.clickId);
    attributed.searchParams.set("utm_source", "global-market-hub");
    attributed.searchParams.set("utm_medium", "affiliate");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([deps.db.clickEvent.create({ data }), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Attribution timeout")), 2000); })]);
    } finally { if (timer) clearTimeout(timer); }
    const response = NextResponse.redirect(attributed, 307);
    if (identity.needsCookie) deps.cookie(response, identity.sessionId);
    return response;
  } catch { return NextResponse.json({ error: "Attribution temporarily unavailable" }, { status: 503 }); }
}
}
