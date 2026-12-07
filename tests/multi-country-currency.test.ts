import assert from "node:assert/strict";
import test from "node:test";
import { getCountry, resolveCountries } from "@/lib/countries";
import { assertMarketCurrency, attributionMarket, canQueryIndiaInventory, formatMarketMoney, marketCurrency } from "@/lib/currency";
import { clickData } from "@/lib/attribution";
import { GET } from "@/app/api/v1/deals/redirect/route";
test("default and dynamic active markets resolve canonical metadata", () => {
 assert.deepEqual(resolveCountries("in").filter(x => x.active).map(x => x.code), ["in"]);
 assert.equal(resolveCountries("in,us,gb").filter(x => x.active).length, 3);
 assert.equal(marketCurrency("us"), "USD"); assert.equal(marketCurrency("gb"), "GBP"); assert.equal(marketCurrency("ae"), "AED"); assert.equal(marketCurrency("sg"), "SGD");
 assert.equal(getCountry("invalid"), undefined);
});
test("preview inventory fails closed and unknown route returns 404 before DB access", async () => {
 assert.equal(resolveCountries("in").find(x => x.code === "us")?.active, false);
 assert.equal(canQueryIndiaInventory("us"), false); assert.equal(canQueryIndiaInventory("in"), true);
 assert.equal((await GET(new Request("https://fixture.test/api/v1/deals/redirect?country=zz"))).status, 404);
 assert.equal((await GET(new Request("https://fixture.test/api/v1/deals/redirect?country=us"))).status, 409);
});
test("exact Decimal currency formatting never converts or rounds silently", () => {
 assert.equal(formatMarketMoney("9007199254740993.12", "us"), "USD 9007199254740993.12");
 assert.equal(formatMarketMoney("1.001", "kw"), "KWD 1.001");
 assert.equal(formatMarketMoney("12", "jp"), "JPY 12");
 assert.throws(() => formatMarketMoney("1.001", "in"));
 assert.throws(() => assertMarketCurrency("us", "INR"));
 assert.throws(() => marketCurrency("zz"));
});
test("click subId binds canonical market and currency guard rejects mismatch", () => {
 const data = clickData({ merchant: "Fixture", targetHost: "fixture.test", country: "us" });
 assert.equal(attributionMarket(data.subId), "us"); assertMarketCurrency(attributionMarket(data.subId), "USD");
 assert.throws(() => assertMarketCurrency(attributionMarket(data.subId), "INR"));
 assert.throws(() => clickData({ merchant: "Fixture", targetHost: "fixture.test", country: "zz" }));
});
