import { timingSafeEqual } from "node:crypto";

export function isAuthorizedCron(request: Request) {
  const configured = process.env.CRON_SECRET;
  const supplied = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!configured || configured.trim() !== configured || /placeholder|replace-with|^pending$/i.test(configured) || !supplied) return false;
  const expected = Buffer.from(configured);
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function unauthorizedCron() {
  return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
}
