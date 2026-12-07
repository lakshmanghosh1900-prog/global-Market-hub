import { assertMarketCurrency, attributionMarket } from "@/lib/currency";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { CommissionStatus, Prisma } from "@prisma/client";
export type Conversion = { externalId: string; subId: string | null; saleAmount: Prisma.Decimal; commission: Prisma.Decimal; currency: string; status: CommissionStatus; eventTimestamp: Date };
export function money(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) throw new Error("Invalid money: decimal string required");
  return new Prisma.Decimal(value);
}
export function parseConversion(input: unknown): Conversion {
  if (!input || typeof input !== "object") throw new Error("Invalid conversion");
  const row = input as Record<string, unknown>;
  if (typeof row.id !== "string" || !row.id || row.id.length > 200 || typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency) || !Object.values(CommissionStatus).includes(row.status as CommissionStatus) || typeof row.updated_at !== "string") throw new Error("Invalid conversion fields");
  const eventTimestamp = new Date(row.updated_at);
  if (!Number.isFinite(eventTimestamp.getTime())) throw new Error("Invalid timestamp");
  if (row.sub_id != null && (typeof row.sub_id !== "string" || row.sub_id.length > 200)) throw new Error("Invalid sub_id");
  return { externalId: row.id, subId: row.sub_id as string ?? null, saleAmount: money(row.sale_amount), commission: money(row.commission), currency: row.currency, status: row.status as CommissionStatus, eventTimestamp };
}
const ranks: Record<CommissionStatus, number> = { pending: 0, validated: 1, payable: 2, invoice_raised: 3, paid: 4, rejected: 5, reversed: 5 };
export function validateTransition(previous: Pick<Conversion, "currency" | "status" | "eventTimestamp">, next: Conversion) {
  if (previous.currency !== next.currency) throw new Error("Currency mismatch");
  if (next.eventTimestamp < previous.eventTimestamp) throw new Error("Stale event");
  if (previous.status !== next.status && (ranks[next.status] < ranks[previous.status] || ["reversed", "rejected"].includes(previous.status))) throw new Error("Invalid status transition");
}
export function effectiveCommission(status: CommissionStatus, amount: Prisma.Decimal) {
  return ["rejected", "reversed"].includes(status) ? new Prisma.Decimal(0) : amount;
}
export function verifyPostback(raw: string, signature: string | null, secret = process.env.CUELINKS_WEBHOOK_SECRET) {
  if (!secret || secret.length < 32 || !signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(raw).digest(), Buffer.from(signature, "hex"));
}
export async function ingestConversion(db: Prisma.TransactionClient, payload: unknown) {
  const conversion = parseConversion(payload);
  assertMarketCurrency(attributionMarket(conversion.subId ?? ""), conversion.currency);
  const key = createHash("sha256").update(JSON.stringify({ ...conversion, eventTimestamp: conversion.eventTimestamp.toISOString() })).digest("hex");
  const existingEvent = await db.postbackEvent.findUnique({ where: { idempotencyKey: key } });
  if (existingEvent) return { duplicate: true };
  await db.postbackEvent.create({ data: { network: "cuelinks", idempotencyKey: key, payload: payload as Prisma.InputJsonValue } });
  const where = { network_externalId: { network: "cuelinks", externalId: conversion.externalId } };
  const previous = await db.merchantTransaction.findUnique({ where });
  if (previous) {
    validateTransition(previous, conversion);
    if (previous.eventTimestamp.getTime() === conversion.eventTimestamp.getTime() && (previous.status !== conversion.status || !previous.saleAmount.equals(conversion.saleAmount) || !previous.commission.equals(conversion.commission) || previous.subId !== conversion.subId)) throw new Error("Conflicting event timestamp");
  }
  const click = conversion.subId ? await db.clickEvent.findUnique({ where: { clickId: conversion.subId.replace(/^[a-z]{2}_/, "") } }) : null;
  const { externalId, ...rest } = conversion;
  const transaction = await db.merchantTransaction.upsert({ where, create: { ...rest, externalId, network: "cuelinks", clickId: click?.clickId ?? null }, update: { ...rest, clickId: click?.clickId ?? previous?.clickId ?? null } });
  const ledger = { amount: effectiveCommission(conversion.status, conversion.commission), currency: conversion.currency, status: conversion.status, paidAt: conversion.status === "paid" ? conversion.eventTimestamp : null };
  await db.commission.upsert({ where: { transactionId: transaction.id }, create: { transactionId: transaction.id, ...ledger }, update: ledger });
  await db.postbackEvent.update({ where: { idempotencyKey: key }, data: { processed: true } });
  return { duplicate: false };
}
