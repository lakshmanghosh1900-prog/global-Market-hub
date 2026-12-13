import assert from "node:assert/strict";
import test from "node:test";
import { isAuthorizedCron, unauthorizedCron } from "@/lib/cron";
import { isAdminRequest } from "@/lib/admin";
import { rateLimit } from "@/lib/rate-limit";
import { GET } from "@/app/api/cron/price-check/route";
import { prisma } from "@/lib/db";
import { runIngest } from "@/lib/cron-jobs";
test("strict cron/admin bearer grammar rejects bare and malformed credentials", () => {
 process.env.CRON_SECRET = "synthetic-cron"; process.env.ADMIN_SECRET = "a".repeat(40);
 for (const value of ["", "synthetic-cron", "Basic synthetic-cron", "Bearer", "Bearer synthetic-cron extra", "Bearer wrong"]) assert.equal(isAuthorizedCron(new Request("https://fixture.test", { headers: { authorization: value } })), false);
 assert.equal(isAuthorizedCron(new Request("https://fixture.test", { headers: { authorization: "Bearer synthetic-cron" } })), true);
 assert.equal(unauthorizedCron().status,401);
 assert.equal(isAdminRequest(new Request("https://fixture.test/admin",{headers:{authorization:process.env.ADMIN_SECRET}})),false);
 assert.equal(isAdminRequest(new Request("https://fixture.test/admin",{headers:{authorization:`Bearer ${process.env.ADMIN_SECRET}`}})),true);
 delete process.env.CRON_SECRET; assert.equal(isAuthorizedCron(new Request("https://fixture.test")),false);
});
test("bounded burst enforcement returns 429 without reflecting request secrets", async () => {
 const request = new Request("https://fixture.test/api/cron/burst-test?token=synthetic-private");
 for(let i=0;i<60;i++) assert.equal(rateLimit(request),null);
 const response=rateLimit(request)!;assert.equal(response.status,429);assert.ok(response.headers.get("retry-after"));assert.equal((await response.text()).includes("synthetic-private"),false);
});
test("authorized price check stays delivery disabled and malformed DB errors are sanitized",async()=>{
 process.env.CRON_SECRET="synthetic-cron";delete process.env.RESEND_API_KEY;delete process.env.RESEND_FROM_EMAIL;
 const original=prisma.priceAlert.findMany;
 try {
 prisma.priceAlert.findMany=(async()=>[]) as typeof original;
 const request=()=>new Request("https://fixture.test/api/cron/price-check",{headers:{authorization:"Bearer synthetic-cron"}});
 const response=await GET(request());assert.equal(response.status,200);const body=await response.json();assert.equal(body.triggered,0);assert.equal(body.delivery,"disabled-provider-not-configured");
 prisma.priceAlert.findMany=(async()=>{throw new Error("synthetic-private-secret");}) as typeof original;
 const failed=await GET(request());assert.equal(failed.status,500);assert.equal((await failed.text()).includes("synthetic-private-secret"),false);
 }finally{prisma.priceAlert.findMany=original;}
});
test("unconfigured ingest is disabled and cannot mutate catalog",async()=>{
 delete process.env.FLIPKART_AFFILIATE_ID;delete process.env.FLIPKART_AFFILIATE_TOKEN;delete process.env.FLIPKART_TOKEN;
 assert.deepEqual(await runIngest(),{mode:"disabled",upserted:0,missingChecked:0});
});
