import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAdminRequest } from "@/lib/admin";
import { rateLimit } from "@/lib/rate-limit";
import { effectiveCommission } from "@/lib/reconciliation";
export async function GET(request: Request) {
 const limited = rateLimit(request); if (limited) return limited;
 if (!isAdminRequest(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
 try {
  const result = await prisma.$transaction(async tx => {
   const clicks = await tx.clickEvent.count();
   const orders = await tx.merchantTransaction.count();
   const attributedOrders = await tx.merchantTransaction.count({ where: { clickId: { not: null } } });
   const groups = await tx.commission.groupBy({ by: ["currency", "status"], _sum: { amount: true }, _count: true });
   const rows = await tx.merchantTransaction.findMany({ include: { ledger: true } });
   const variances = rows.filter(row => !row.ledger || row.currency !== row.ledger.currency || row.status !== row.ledger.status || !effectiveCommission(row.status, row.commission).equals(row.ledger.amount)).map(row => row.id);
   return { clicks, orders, attributedOrders, commissions: groups.map(row => ({ currency: row.currency, status: row.status, amount: row._sum.amount?.toFixed(2) ?? "0.00", count: row._count })), varianceTransactionIds: variances };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
 } catch { return Response.json({ error: "Revenue database unavailable" }, { status: 503 }); }
}
