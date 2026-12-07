import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAuthorizedCron, unauthorizedCron } from "@/lib/cron";
import { fetchCuelinksTransactions } from "@/lib/connectors/cuelinks";
import { ingestConversion } from "@/lib/reconciliation";
export async function GET(request: Request) {
 if (!isAuthorizedCron(request)) return unauthorizedCron();
 const source = "cuelinks-reconciliation";
 const startedAt = new Date();
 try {
  const last = await prisma.ingestRun.findFirst({ where: { source, status: "success" }, orderBy: { startedAt: "desc" } });
  const since = last ? new Date(last.startedAt.getTime() - 86400000).toISOString() : "1970-01-01T00:00:00.000Z";
  let count = 0;
  let page = 1;
  while (page <= 100) {
   const result = await fetchCuelinksTransactions(since, page);
   for (const payload of result.transactions) {
    await prisma.$transaction(tx => ingestConversion(tx, payload), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    count++;
   }
   const next = result.meta.next_page ?? (result.meta.total_pages && page < result.meta.total_pages ? page + 1 : null);
   if (!next) break;
   if (next <= page || next > 100) throw new Error("Incomplete pagination");
   page = next;
  }
  await prisma.ingestRun.create({ data: { source, status: "success", startedAt, finishedAt: new Date(), upserted: count } });
  return Response.json({ success: true, processed: count });
 } catch { return Response.json({ error: "Reconciliation failed; cursor not advanced" }, { status: 503 }); }
}
