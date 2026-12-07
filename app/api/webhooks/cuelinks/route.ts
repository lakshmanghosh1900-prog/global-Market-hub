import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ingestConversion, verifyPostback } from "@/lib/reconciliation";
export async function POST(request: Request) {
 const raw = await request.text();
 if (raw.length > 65536) return Response.json({ error: "Payload too large" }, { status: 413 });
 if (!verifyPostback(raw, request.headers.get("x-cuelinks-signature"))) return Response.json({ error: "Invalid signature" }, { status: 401 });
 try {
  const payload: unknown = JSON.parse(raw);
  const result = await prisma.$transaction(tx => ingestConversion(tx, payload), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return Response.json(result);
 } catch (error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return Response.json({ duplicate: true });
  return Response.json({ error: "Conversion rejected or temporarily unavailable" }, { status: 409 });
 }
}
