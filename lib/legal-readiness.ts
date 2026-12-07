export const requiredLegalFields = ["LEGAL_ENTITY_NAME", "GRIEVANCE_OFFICER_NAME", "GRIEVANCE_OFFICER_EMAIL", "BUSINESS_ADDRESS"] as const;
export function legalValue(name: string): string | null {
  const value = process.env[name]?.trim();
  if (!value || /pending|placeholder|example\.(com|org)|replace[- ]|your[-_ ]|<|>/i.test(value)) return null;
  if (name.endsWith("EMAIL") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null;
  return value;
}
export const missingLegalFields = () => requiredLegalFields.filter((name) => !legalValue(name));
