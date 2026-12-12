import { getAnalysis, listAnalyses, sessionUser } from "@/lib/db";
import { jsonError } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: the signed-in user's saved analyses. GET ?id=N: one full result (only if it's theirs). */
export async function GET(req: Request) {
  const u = sessionUser(req);
  if (!u) return jsonError(401, "Sign in to see your saved runs.");
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (id) {
    const r = getAnalysis(u.id, id);
    return r ? Response.json({ result: r }, { headers: { "Cache-Control": "no-store" } }) : jsonError(404, "Not found.");
  }
  return Response.json({ runs: listAnalyses(u.id) }, { headers: { "Cache-Control": "no-store" } });
}
