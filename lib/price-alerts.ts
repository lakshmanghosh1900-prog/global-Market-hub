import { Prisma } from "@prisma/client";
export function isValidTargetPrice(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 99_999_999.99) return false;
  return Math.abs(Math.round(value * 100) - value * 100) < Number.EPSILON * 1000;
}

export function isVerifiedPriceDrop(current: Prisma.Decimal, previous: Prisma.Decimal | undefined, target: Prisma.Decimal, inStock: boolean) {
 return inStock && previous !== undefined && current.isFinite() && previous.isFinite()
  && current.greaterThanOrEqualTo(0) && current.lessThan(previous) && current.lessThanOrEqualTo(target);
}
