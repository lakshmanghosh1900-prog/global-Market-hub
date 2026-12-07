import { compareProducts } from "@/lib/product-comparison";
import { rateLimit } from "@/lib/rate-limit";
export async function GET(request: Request) {
 const limited=rateLimit(request); if(limited) return limited;
 const ids=new URL(request.url).searchParams.getAll("id");
 if (!ids.length || ids.length>10 || ids.some(id=>!/^[A-Za-z0-9_-]{1,128}$/.test(id))) return Response.json({error:"Invalid comparison identifiers"},{status:400});
 try {return Response.json({products:await compareProducts(ids)},{headers:{"Cache-Control":"no-store"}});}
 catch {return Response.json({error:"Comparison temporarily unavailable"},{status:503});}
}
