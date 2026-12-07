export const CONSENT_KEY = "gmh-optional-storage-consent-v1";
export const CONSENT_EVENT = "gmh-consent-changed";
export function chatStorageAllowed() {
  try { return typeof window !== "undefined" && window.localStorage.getItem(CONSENT_KEY) === "accepted"; }
  catch { return false; }
}
export function setStorageConsent(accepted: boolean) {
  try {
    window.localStorage.setItem(CONSENT_KEY, accepted ? "accepted" : "declined");
    if (!accepted) window.localStorage.removeItem("gmh-chat-history-v1");
  } catch { /* Keep optional persistence disabled when storage is unavailable. */ }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
