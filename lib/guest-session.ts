import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE = 365 * 24 * 60 * 60;
function secret() {
  const value = process.env.HMAC_SECRET;
  if (!value || value.length < 32 || /placeholder|replace-with|local-development/i.test(value)) {
    throw new Error("Guest session signing is not configured");
  }
  return value;
}
export function signGuestSession(id: string, now = Math.floor(Date.now() / 1000)) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid guest session identifier");
  const body = `${id}.${now + MAX_AGE}`;
  return `${body}.${createHmac("sha256", secret()).update(body).digest("hex")}`;
}
export function readGuestSession(value: string | undefined, now = Math.floor(Date.now() / 1000)) {
  const key = secret();
  if (!value || value.length > 160) return null;
  const match = /^([0-9a-f-]{36})\.([0-9]{1,12})\.([0-9a-f]{64})$/i.exec(value);
  if (!match) return null;
  const expiry = Number(match[2]);
  if (expiry <= now || expiry > now + MAX_AGE) return null;
  const expected = createHmac("sha256", key).update(`${match[1]}.${match[2]}`).digest();
  return timingSafeEqual(expected, Buffer.from(match[3], "hex")) ? match[1] : null;
}

// Unsigned identifiers are bearer credentials. Migration must be explicitly time boxed.
export function legacyGuestSession(value: string | undefined, now = Date.now()) {
  secret();
  const deadline = Date.parse(process.env.GUEST_LEGACY_MIGRATION_UNTIL ?? "");
  if (!Number.isFinite(deadline) || now >= deadline) return null;
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null;
}
