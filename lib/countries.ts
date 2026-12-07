import countrySource from "@/data/countries.json";

export type CountryMetadata = {
  code: string;
  name: string;
  active: boolean;
  currency: string;
  locale: string;
  launchStatus: "active" | "coming_soon";
  supportedMerchants: string[];
};

export function resolveCountries(active = process.env.ACTIVE_COUNTRIES ?? "in"): CountryMetadata[] {
 const enabled = new Set(active.split(",").map(code => code.trim().toLowerCase()));
 return countrySource.map(country => ({ ...country, active: enabled.has(country.code), launchStatus: enabled.has(country.code) ? "active" : "coming_soon", supportedMerchants: country.code === "in" ? ["flipkart"] : [] }));
}
export const countryRegistry = resolveCountries();

export const defaultCountry = "in";

export function getCountry(code: string) {
  return resolveCountries().find((country) => country.code === code.toLowerCase());
}

export function getActiveCountries() {
  return resolveCountries().filter((country) => country.active);
}
