import { randomUUID } from "node:crypto";
export function clickData(input: { merchant: string; targetHost: string; productId?: string; campaignId?: string; sessionId?: string }) {
 const clickId = randomUUID();
 return { ...input, sessionId: input.sessionId || randomUUID(), clickId, subId: clickId, campaignId: input.campaignId ?? null };
}
