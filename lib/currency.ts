import { Prisma } from "@prisma/client";
import { getCountry } from "@/lib/countries";
export function marketCurrency(country: string) {
 const market = getCountry(country); if (!market) throw new Error("Unknown market"); return market.currency;
}
export function assertMarketCurrency(country: string, currency: string) {
 if (marketCurrency(country) !== currency) throw new Error("Market currency mismatch");
}
export function formatMarketMoney(value: string | Prisma.Decimal, country: string) {
 const currency = marketCurrency(country);
 const digits = ["JPY", "KRW", "VND"].includes(currency) ? 0 : ["KWD", "BHD", "OMR"].includes(currency) ? 3 : 2;
 const decimal = new Prisma.Decimal(value);
 if (!decimal.isFinite() || decimal.decimalPlaces() > digits) throw new Error("Invalid currency precision");
 return `${currency} ${decimal.toFixed(digits)}`;
}
// Existing catalog/offer schema is exclusively INR; other markets must not query it.
export function canQueryIndiaInventory(country: string) { return country.toLowerCase() === "in" && marketCurrency(country) === "INR"; }
export function attributionMarket(subId: string) { return /^([a-z]{2})_[0-9a-f-]{36}$/.exec(subId)?.[1] ?? "in"; }
