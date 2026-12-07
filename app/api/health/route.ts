import { hasCuelinksCredentials } from "@/lib/config";
import { missingLegalFields } from "@/lib/legal-readiness";
import { logOperationalEvent } from "@/lib/operational-logging";

export const dynamic = "force-dynamic";

/** Configuration readiness only; does not connect to databases or providers. */
export async function GET() {
  const mode = ["production", "development", "test"].includes(process.env.NODE_ENV || "") ? process.env.NODE_ENV : "unknown";
  try {
    const readiness = {
      databaseConfigured: Boolean(process.env.DATABASE_URL?.trim()),
      redirectSigningConfigured: Boolean((process.env.HMAC_SECRET || process.env.AFFILIATE_REDIRECT_SECRET)?.trim()),
      legalConfigured: missingLegalFields().length === 0,
    };
    const configurationReady = Object.values(readiness).every(Boolean);
    logOperationalEvent("health_checked", mode || "unknown");
    return Response.json({ status: "alive", timestamp: new Date().toISOString(), environment: mode, database: readiness.databaseConfigured ? "configured" : "unconfigured", providers: { cuelinks: hasCuelinksCredentials() }, legalReady: readiness.legalConfigured, mode, configurationReady, readiness, dependenciesVerified: false }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    logOperationalEvent("health_failed", mode || "unknown");
    return Response.json({ status: "unavailable", mode, configurationReady: false, dependenciesVerified: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
