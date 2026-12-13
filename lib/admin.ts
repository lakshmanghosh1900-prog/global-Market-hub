import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Allowlisted nonces fail closed after process restart. Bounded per worker.
const sessions = new Map<string, number>();
const SESSION_LIMIT = 4096;
export function adminSessionToken(request: Request) {
  try { return decodeURIComponent(request.headers.get("cookie")?.match(/(?:^|;\s*)gmh_admin_session=([^;]+)/)?.[1] ?? ""); }
  catch { return ""; }
}
export function revokeAdminSession(token: string) { sessions.delete(token.split(".")[0]); }
export function clearAdminCookieHeader() {
  return "gmh_admin_session=; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=0" + (process.env.NODE_ENV === "production" ? "; Secure" : "");
}
const ADMIN_COOKIE = "gmh_admin_session";

export function isAdminSecretConfigured() {
  const secret = process.env.ADMIN_SECRET;
  return Boolean(secret && secret !== "placeholder" && secret.length >= 32);
}

function matchesSecret(candidate: string | null | undefined) {
  const expected = process.env.ADMIN_SECRET;
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function sessionSignature(body: string) {
  return createHmac("sha256", process.env.ADMIN_SECRET ?? "").update(`admin-session:${body}`).digest("hex");
}
export function validAdminSession(token: string | undefined, now = Math.floor(Date.now() / 1000)) {
  if (!isAdminSecretConfigured() || !token || token.length > 200) return false;
  const match = /^([a-f0-9]{64})\.([0-9]{1,12})\.([a-f0-9]{64})$/.exec(token);
  if (!match) return false;
  const expiry = Number(match[2]);
  if (sessions.get(match[1]) !== expiry || expiry <= now || expiry > now + 28800) return false;
  return timingSafeEqual(Buffer.from(sessionSignature(`${match[1]}.${match[2]}`), "hex"), Buffer.from(match[3], "hex"));
}
export function isAdminRequest(request: Request, providedSecret?: string) {
  if (!isAdminSecretConfigured()) return false;
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) return false;
  }
  let token: string | undefined;
  try { token = decodeURIComponent(request.headers.get("cookie")?.match(/(?:^|;\s*)gmh_admin_session=([^;]+)/)?.[1] ?? ""); }
  catch { return false; }
  return matchesSecret(providedSecret) || matchesSecret(request.headers.get("x-admin-secret")) ||
    matchesSecret(/^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1]) || validAdminSession(token);
}
export function adminCookieHeader() {
  if (!isAdminSecretConfigured()) return "";
  const now = Math.floor(Date.now() / 1000);
  for (const [nonce, expiry] of Array.from(sessions)) if (expiry <= now) sessions.delete(nonce);
  if (sessions.size >= SESSION_LIMIT) sessions.delete(sessions.keys().next().value!);
  const nonce = randomBytes(32).toString("hex");
  sessions.set(nonce, now + 28800);
  const body = `${nonce}.${now + 28800}`;
  return `${ADMIN_COOKIE}=${body}.${sessionSignature(body)}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=28800${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export async function hasAdminCookie() {
  return validAdminSession((await cookies()).get(ADMIN_COOKIE)?.value);
}
