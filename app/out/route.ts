import { getCommerceIdentity, setGuestCookie } from "@/lib/commerce-auth";
import { clickData } from "@/lib/attribution";
import { convertCuelinksLink } from "@/lib/connectors/cuelinks";
import { NextResponse } from "next/server";
import { merchantFromHost } from "@/lib/affiliate";
import { hasRedirectSecret, isAllowedAffiliateUrl, isValidSignature, trackedMerchantUrl } from "@/lib/redirect";
import { isCuelinksTrackingUrl } from "@/lib/connectors/cuelinks";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const target = requestUrl.searchParams.get("url");
  const timestamp = Number(requestUrl.searchParams.get("ts"));
  const signature = requestUrl.searchParams.get("sig");
  const productId = requestUrl.searchParams.get("pid") ?? undefined;

  if (!target || !signature || !productId || !Number.isFinite(timestamp)) {
    return NextResponse.json({ error: "Missing redirect token" }, { status: 401 });
  }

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
    product = await prisma.product.findFirst({
      where: { id: productId, isDelisted: false, inStock: true },
      select: { id: true, affiliateUrl: true, merchant: true, isFixture: true, affiliateCampaignId: true, affiliateNetwork: true },
    });
  } catch {
    return NextResponse.json({ error: "Seller offers are temporarily unavailable" }, { status: 503 });
  }
  const destinationMatches = product?.affiliateNetwork === "cuelinks"
    ? isCuelinksTrackingUrl(target)
    : product?.affiliateUrl === target;
  if (!product || product.isFixture || product.merchant !== merchant || !destinationMatches) {
    return NextResponse.json({ error: "Seller destination does not match the live product offer" }, { status: 403 });
  }

  try {
    const identity = await getCommerceIdentity();
    const data = clickData({ sessionId: identity.sessionId, merchant, targetHost: targetUrl.hostname, productId: product.id, campaignId: product.affiliateCampaignId?.toString() });
    const destination = product.affiliateNetwork === "cuelinks" ? (await convertCuelinksLink({ url: product.affiliateUrl, subid: data.subId })).tracking_url : trackedMerchantUrl(target);
    if (product.affiliateNetwork === "cuelinks" && !isCuelinksTrackingUrl(destination)) throw new Error("Invalid attribution destination");
    await prisma.clickEvent.create({ data });
    const response = NextResponse.redirect(destination, 307);
    if (identity.needsCookie) setGuestCookie(response, identity.sessionId);
    return response;
  } catch { return NextResponse.json({ error: "Attribution temporarily unavailable" }, { status: 503 }); }
}
