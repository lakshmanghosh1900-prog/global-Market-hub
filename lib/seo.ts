import { legalValue, missingLegalFields } from "@/lib/legal-readiness";
export const siteUrl = () => {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return process.env.NODE_ENV === "production" ? "https://global-market-hub.invalid" : "http://localhost:3000";
};

export const organizationJsonLd = () => {
  if (missingLegalFields().length) return null;
  const url = siteUrl();
  if (!url.startsWith("https://") || new URL(url).hostname.endsWith(".invalid")) return null;
  return {
    "@context": "https://schema.org", "@type": "Organization",
    name: process.env.NEXT_PUBLIC_BRAND_NAME || "Global Market Hub",
    legalName: legalValue("LEGAL_ENTITY_NAME"), url,
    contactPoint: { "@type": "ContactPoint", contactType: "grievance", name: legalValue("GRIEVANCE_OFFICER_NAME"), email: legalValue("GRIEVANCE_OFFICER_EMAIL") },
    address: legalValue("BUSINESS_ADDRESS"),
  };
};

export const safeJsonLd = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
