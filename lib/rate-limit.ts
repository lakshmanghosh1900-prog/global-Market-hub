// Per-process protection. The global bucket also bounds requests with rotating keys.
export class SlidingWindowLimiter {
  private buckets = new Map<string, number[]>();
  constructor(private limit = 60, private windowMs = 60000, private maxKeys = 4096) {}
  check(key: string, now = Date.now()) {
    for (const [id, hits] of Array.from(this.buckets)) if (!hits.length || hits[hits.length - 1] <= now - this.windowMs) this.buckets.delete(id);
    if (!this.buckets.has(key) && this.buckets.size >= this.maxKeys) return { allowed: false, retryAfter: Math.max(1, Math.ceil(this.windowMs / 1000)) };
    const hits = (this.buckets.get(key) ?? []).filter(time => time > now - this.windowMs);
    if (hits.length >= this.limit) return { allowed: false, retryAfter: Math.max(1, Math.ceil((hits[0] + this.windowMs - now) / 1000)) };
    hits.push(now);
    this.buckets.set(key, hits);
    return { allowed: true, retryAfter: 0 };
  }
}
const limiter = new SlidingWindowLimiter();
export function rateLimit(request: Request): Response | null {
  // Do not trust caller-supplied forwarding headers as identity.
  const result = limiter.check(new URL(request.url).pathname);
  return result.allowed ? null : Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(result.retryAfter), "Cache-Control": "no-store" } });
}
