import { getCountry } from "@/lib/countries";
import { canQueryIndiaInventory } from "@/lib/currency";
import { getCommerceIdentity, setGuestCookie } from "@/lib/commerce-auth";
import { clickData } from "@/lib/attribution";
import { convertCuelinksLink } from "@/lib/connectors/cuelinks";
import { rateLimit } from "@/lib/rate-limit";
import { NextResponse } from "next/server";
import { isCuelinksDateWindowOpen, isCuelinksTrackingUrl } from "@/lib/connectors/cuelinks";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const country = new URL(request.url).searchParams.get("country") ?? "in";
  if (!getCountry(country)) return Response.json({ error: "Unknown market" }, { status: 404 });
  if (!getCountry(country)?.active || !canQueryIndiaInventory(country)) return Response.json({ error: "No verified local inventory" }, { status: 409 });

  const limited = rateLimit(request);
  if (limited) return limited;
  const offerId = Number(new URL(request.url).searchParams.get("offerId"));
  if (!Number.isSafeInteger(offerId) || offerId <= 0) return NextResponse.json({ error: "A valid offer is required" }, { status: 400 });
  try {
    const offer = await prisma.cuelinksOffer.findUnique({ where: { externalId: offerId }, select: { campaignId: true, campaignName: true, trackingUrl: true, status: true, isActive: true, startDate: true, endDate: true } });
    if (!offer || !offer.isActive || offer.status !== "live" || !isCuelinksDateWindowOpen(offer.startDate, offer.endDate) || !isCuelinksTrackingUrl(offer.trackingUrl)) {
      return NextResponse.json({ error: "This deal is no longer available" }, { status: 409 });
    }
    const identity = await getCommerceIdentity();
    const data = clickData({ sessionId: identity.sessionId, merchant: offer.campaignName, targetHost: new URL(offer.trackingUrl).hostname, campaignId: String(offer.campaignId) });
    const converted = await convertCuelinksLink({ url: offer.trackingUrl, subid: data.subId });
    if (!converted.affiliated || !isCuelinksTrackingUrl(converted.tracking_url)) return NextResponse.json({ error: "Attribution unavailable" }, { status: 503 });
    await prisma.clickEvent.create({ data });
    const response = NextResponse.redirect(converted.tracking_url, 307);
    if (identity.needsCookie) setGuestCookie(response, identity.sessionId);
    return response;
  } catch {
    return NextResponse.json({ error: "Deal links are temporarily unavailable" }, { status: 503 });
  }
}
