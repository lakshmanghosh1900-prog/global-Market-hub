import assert from "node:assert/strict";
import test from "node:test";
import { Prisma, type PrismaClient } from "@prisma/client";
import { sharedUpsert, type SyncProduct } from "@/lib/products/upsert";
import { isVerifiedPriceDrop } from "@/lib/price-alerts";

const product = (sku: string, merchant = "Flipkart"): SyncProduct => ({ sku, merchant, slug: merchant + sku, title: "Phone " + sku, price: 99.5, mrp: 120, brand: "Fixture", image: null, gallery: [], description: null, gtin: null, affiliateUrl: "https://www.flipkart.com/item?pid=" + sku, inStock: true, category: "mobiles" });
type Row = SyncProduct & { id: string; duplicateReview?: boolean; missingRuns?: number; oosSince?: Date | null };
function database(failSku?: string, failHistory = false) {
 let rows: Row[] = [], history: Array<Record<string, unknown>> = [], commits = 0, rollbacks = 0;
 const db = { async $transaction(run: (tx: unknown) => Promise<unknown>) {
  const draft = rows.map(p => ({...p})), snapshots = [...history];
  const tx = {
   product: {
    async findUnique({where}: {where: {merchant_sku: {merchant: string; sku: string}}}) {return draft.find(p => p.merchant === where.merchant_sku.merchant && p.sku === where.merchant_sku.sku) ?? null;},
    async findFirst({where}: {where: {merchant: string; gtin: string}}) {return draft.find(p => p.merchant === where.merchant && p.gtin === where.gtin) ?? null;},
    async findMany({where}: {where: Record<string, unknown>}) {return draft.filter(p => Object.entries(where).every(([k,v]) => p[k as keyof Row] === v));},
    async create({data}: {data: SyncProduct}) {if(data.sku === failSku) throw Error("injected product failure"); const p = {...data,id: String(draft.length + 1)}; draft.push(p); return p;},
    async update({where,data}: {where: {id: string}; data: Partial<Row>}) {const i = draft.findIndex(p => p.id === where.id); draft[i] = {...draft[i],...data}; return draft[i];},
   },
   priceHistory: {async create({data}: {data: Record<string, unknown>}) {if(failHistory) throw Error("injected snapshot failure"); snapshots.push(data);return data;}},
  };
  try {const result=await run(tx); rows=draft;history=snapshots;commits++;return result;}catch(error){rollbacks++;throw error;}
 }};
 return {db: db as unknown as PrismaClient, rows:()=>rows, history:()=>history, counts:()=>({commits,rollbacks})};
}
test("batch commit and snapshots only for initial insert or price/mrp/stock changes", async()=>{
 const d=database(); const p=product("A");
 await sharedUpsert([p],{source:"flipkart"},d.db);
 await sharedUpsert([{...p,price:99.50,title:"Updated title"}],{source:"flipkart"},d.db);
 assert.equal(d.history().length,1);
 for(const update of [{price:98.1},{mrp:null},{inStock:false}]) await sharedUpsert([Object.assign(p,update)],{source:"flipkart"},d.db);
 assert.equal(d.history().length,4);assert.equal(d.rows().length,1);assert.equal(d.counts().commits,5);
});
test("failed batch rolls back products and history",async()=>{
 const d=database("B");await assert.rejects(sharedUpsert([product("A"),product("B")],{source:"flipkart"},d.db));
 assert.equal(d.rows().length,0);assert.equal(d.history().length,0);assert.equal(d.counts().rollbacks,1);
 const h=database(undefined,true);await assert.rejects(sharedUpsert([product("A")],{source:"flipkart"},h.db));assert.equal(h.rows().length,0);
});
test("chunk failure preserves earlier committed batch without delisting",async()=>{
 const d=database("100");await assert.rejects(sharedUpsert(Array.from({length:101},(_,i)=>product(String(i))),{source:"flipkart",completeSnapshot:true},d.db));
 assert.equal(d.rows().length,100);assert.equal(d.history().length,100);assert.deepEqual(d.counts(),{commits:1,rollbacks:1});
});
test("merchant isolation and title-only duplicates never merge distinct SKUs",async()=>{
 const d=database(); const p=product("A");await sharedUpsert([p],{source:"flipkart"},d.db);
 await sharedUpsert([{...p,merchant:"Other",slug:"other"},{...p,sku:"B",slug:"B"}],{source:"flipkart"},d.db);
 assert.equal(d.rows().length,3);assert.equal(d.rows()[0].merchant,"Flipkart");assert.equal(d.rows()[0].sku,"A");assert.equal(d.rows()[0].duplicateReview,true);
});
test("same-merchant GTIN matches but cross-merchant GTIN cannot overwrite",async()=>{
 const d=database();await sharedUpsert([{...product("A"),gtin:"123"}],{source:"flipkart"},d.db);
 await sharedUpsert([{...product("B"),gtin:"123"}],{source:"flipkart"},d.db);assert.equal(d.rows().length,1);
 await sharedUpsert([{...product("B","Other"),gtin:"123"}],{source:"flipkart"},d.db);assert.equal(d.rows().length,2);
});
test("empty, mixed snapshot and invalid price rejected without any transactions",async()=>{
 const d=database();for(const products of [[],[product("A"),product("B","Other")],[{...product("A"),price:NaN}],[{...product("A"),price:1.001}],[{...product("A"),mrp:100_000_000}]]) await assert.rejects(sharedUpsert(products,{source:"flipkart",completeSnapshot:true},d.db));
 assert.deepEqual(d.counts(),{commits:0,rollbacks:0});
});
test("verified Decimal price drops reject increases, unchanged, absent history and OOS",()=>{
 const dec=(v:string)=>new Prisma.Decimal(v);
 assert.equal(isVerifiedPriceDrop(dec("0.29"),dec("0.30"),dec("0.29"),true),true);
 for(const [current,previous,stock] of [["0.30","0.30",true],["0.31","0.30",true],["0.29","0.30",false]] as const) assert.equal(isVerifiedPriceDrop(dec(current),dec(previous),dec("0.30"),stock),false);
 assert.equal(isVerifiedPriceDrop(dec("1"),undefined,dec("2"),true),false);
});

test("complete snapshot stock transitions create history once and preserve missing-run policy", async()=>{
 const d=database();await sharedUpsert([product("A"),product("B")],{source:"flipkart"},d.db);
 for(let i=0;i<3;i++) await sharedUpsert([product("A")],{source:"flipkart",completeSnapshot:true},d.db);
 assert.equal(d.history().length,3);
 const missing=d.rows().find(p=>p.sku === "B")!;
 assert.equal(missing.inStock,false);assert.equal(missing.missingRuns,3);
 assert.equal((missing as Row & {isDelisted:boolean}).isDelisted,true);
});
