/** Allowlisted operational events: never serialize exceptions or environment values. */
export function logOperationalEvent(event: "health_checked" | "health_failed", mode: string) {
  console.info(JSON.stringify({ event, service: "global-market-hub", mode: ["production", "development", "test"].includes(mode) ? mode : "unknown" }));
}
