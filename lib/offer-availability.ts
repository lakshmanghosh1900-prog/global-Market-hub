export function offerIsFresh(lastSync: Date, now = Date.now()) {
 const age = now - lastSync.getTime();
 return Number.isFinite(age) && age >= -60_000 && age <= 24 * 60 * 60 * 1000;
}
