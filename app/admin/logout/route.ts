import { adminSessionToken, clearAdminCookieHeader, isAdminRequest, revokeAdminSession } from "@/lib/admin";
import { rateLimit } from "@/lib/rate-limit";
export async function POST(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  if (!isAdminRequest(request)) return Response.json({ error: "Admin authentication required" }, { status: 401 });
  revokeAdminSession(adminSessionToken(request));
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearAdminCookieHeader(), "Cache-Control": "no-store" } });
}
