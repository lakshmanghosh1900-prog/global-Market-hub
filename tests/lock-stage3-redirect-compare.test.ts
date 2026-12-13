import assert from "node:assert/strict";
import test from "node:test";
import { Prisma, type PrismaClient } from "@prisma/client";
import { createOutboundHandler } from "@/lib/outbound-handler";
import { createSignedRedirect, isAllowedAffiliateUrl } from "@/lib/redirect";
import { compareProducts } from "@/lib/product-comparison";
import { GET as comparisonGET } from "@/app/api/products/compare/route";
import { GET as dealGET } from "@/app/api/v1/deals/redirect/route";
process.env.HMAC_SECRET="synthetic-stage3-secret";
process.env.FLIPKART_AFFILIATE_ID="fixture-affiliate";
const target="https://www.flipkart.com/item?pid=A&color=red%20blue";
const offer=()=>({id:"offer_A",affiliateUrl:target,merchant:"Flipkart",isFixture:false,affiliateNetwork:null,affiliateCampaignId:null,lastSync:new Date(),inStock:true,isDelisted:false});
function handler(value: ReturnType<typeof offer>|null=offer(), fail=false) {
 const clicks: Record<string,unknown>[]=[];
 const db={product:{async findFirst(){return value;}},clickEvent:{async create({data}:{data:Record<string,unknown>}){if(fail)throw Error("synthetic-private-db-detail");clicks.push(data);return data;}}} as unknown as PrismaClient;
 return {clicks,run:createOutboundHandler({db,identity:async()=>({user:null,userId:null,sessionId:"fixture-session",needsCookie:false}),cookie:()=>{},convert:async()=>{throw Error("external conversion prohibited in tests");}})};
}
const request=(url=target,id="offer_A",ua="Browser")=>new Request("https://market.test"+createSignedRedirect(url,id),{headers:{"user-agent":ua}});
test("valid outbound preserves query and records session/click attribution",async()=>{
 const h=handler();const response=await h.run(request());assert.equal(response.status,307);
 const url=new URL(response.headers.get("location")!);assert.equal(url.hostname,"www.flipkart.com");assert.equal(url.searchParams.get("pid"),"A");assert.equal(url.searchParams.get("color"),"red blue");assert.equal(url.searchParams.get("affid"),"fixture-affiliate");assert.equal(h.clicks.length,1);assert.equal(url.searchParams.get("affExtParam1"),h.clicks[0].clickId);assert.equal(h.clicks[0].sessionId,"fixture-session");assert.equal(url.searchParams.get("utm_medium"),"affiliate");
});
test("unapproved hosts and open redirects never emit Location or click records",async()=>{
 for(const url of ["https://evil.test/item","https://evil.flipkart.com/item","https://www.flipkart.com.evil.test/item","http://www.flipkart.com/item","https://user:pass@www.flipkart.com/item"]){const h=handler();assert.equal(isAllowedAffiliateUrl(url),false);const r=await h.run(request(url));assert.equal(r.status,403);assert.equal(r.headers.has("location"),false);assert.equal(h.clicks.length,0);}
});
test("missing, fixture, stale and mismatched offers fail closed",async()=>{
 for(const value of [null,{...offer(),inStock:false},{...offer(),isDelisted:true},{...offer(),isFixture:true},{...offer(),lastSync:new Date(0)},{...offer(),affiliateUrl:target+"&wrong=1"}]){const h=handler(value);const r=await h.run(request());assert.equal(r.status,403);assert.equal(r.headers.has("location"),false);assert.equal(h.clicks.length,0);}
});
test("click database failure is generic, non-destructive and never redirects",async()=>{
 const h=handler(offer(),true);const r=await h.run(request());assert.equal(r.status,503);assert.equal(r.headers.has("location"),false);assert.equal((await r.text()).includes("synthetic-private"),false);assert.equal(h.clicks.length,0);
});
test("malformed identifiers and automated click agents rejected",async()=>{
 const h=handler();assert.equal((await h.run(request(target,"bad/id"))).status,400);assert.equal((await h.run(request(target,"offer_A","crawler"))).status,403);assert.equal(h.clicks.length,0);
});
test("Decimal comparison and history stay exact, bounded and merchant isolated",async()=>{
 const dec=(v:string)=>new Prisma.Decimal(v);let observed: unknown;
 const rows=[{id:"a",title:"A",merchant:"Flipkart",price:dec("0.29"),mrp:dec("0.30"),inStock:true,isDelisted:false,affiliateUrl:target,lastSync:new Date(),priceHistory:[{price:dec("0.30"),mrp:null,currency:"INR",inStock:false,recordedAt:new Date(0)}]}, {id:"b",title:"B",merchant:"Amazon-curated",price:dec("19.99"),mrp:null,inStock:false,isDelisted:false,affiliateUrl:"https://www.amazon.in/dp/A",lastSync:new Date(),priceHistory:[]}];
 const db={product:{async findMany(args:unknown){observed=args;return rows;}}} as unknown as PrismaClient;
 const products=await compareProducts(["a","b"],db);assert.equal(products[0].price,"0.29");assert.equal(products[0].discountPercent,"3.33");assert.equal(products[0].history[0].price,"0.30");assert.equal(products[0].merchant,"Flipkart");assert.equal(products[1].price,"19.99");assert.equal(products[1].available,false);assert.equal(products[1].history.length,0);assert.equal(JSON.stringify(products).includes("affiliateUrl"),false);
 const query=observed as {select:{priceHistory:{take:number}};where:{id:{in:string[]}}};assert.equal(query.select.priceHistory.take,30);assert.deepEqual(query.where.id.in,["a","b"]);
 rows[0].lastSync=new Date(0);assert.equal((await compareProducts(["a"],db))[0].available,false);
 await assert.rejects(compareProducts([],db));await assert.rejects(compareProducts(Array(11).fill("a"),db));
});
test("public comparison and deal endpoints reject malformed identifiers before DB/provider calls",async()=>{
 assert.equal((await comparisonGET(new Request("https://market.test/api/products/compare?id=bad%2Fid"))).status,400);
 assert.equal((await dealGET(new Request("https://market.test/api/v1/deals/redirect?offerId=invalid"))).status,400);
});
test("burst guard returns 429 without redirect or click writes",async()=>{
 const h=handler();let blocked=false;for(let i=0;i<65;i++){const r=await h.run(request());if(r.status===429){blocked=true;assert.equal(r.headers.has("location"),false);assert.ok(r.headers.has("retry-after"));break;}}assert.equal(blocked,true);
});
