import { getCountry } from "@/lib/countries";
import { randomUUID } from "node:crypto";
export function clickData(input: { merchant: string; targetHost: string; productId?: string; campaignId?: string; sessionId?: string; country?: string }) {
 const { country = "in", ...fields } = input;
 if (!getCountry(country)) throw new Error("Unknown market");
 const clickId = randomUUID();
 return { ...fields, sessionId: input.sessionId || randomUUID(), clickId, subId: country === "in" ? clickId : `${country}_${clickId}`, campaignId: input.campaignId ?? null };
}
