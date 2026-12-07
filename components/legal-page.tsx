import { legalValue, missingLegalFields } from "@/lib/legal-readiness";
import type { ReactNode } from "react";
import { Header } from "@/components/header";

export function LegalPage({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return <><Header /><main className="shell legal-main"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><LegalReadinessNotice /><div className="legal-copy">{children}</div></main></>;
}

export const brandName = () => process.env.BRAND_NAME || process.env.NEXT_PUBLIC_BRAND_NAME || "Global Market Hub";
export const legalEntity = () => legalValue("LEGAL_ENTITY_NAME") || "Pending owner verification";
export const grievance = () => ({ name: legalValue("GRIEVANCE_OFFICER_NAME") || "Pending owner verification", email: legalValue("GRIEVANCE_OFFICER_EMAIL") || "Contact email pending owner verification", address: legalValue("BUSINESS_ADDRESS") || "Business address pending owner verification" });
export function LegalReadinessNotice() {
  const missing = missingLegalFields();
  return missing.length ? <aside role="note" className="notice"><strong>Compliance setup pending</strong><p>Required owner information is missing or unverified: {missing.join(", ")}. Legal readiness has not been established. Privacy and grievance contact details must be verified before launch.</p></aside> : null;
}
