import { geocode, mapToken } from "@/lib/mapbox";
import { GeocodeBody, guard, jsonError } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Detroit-bounded place search. Runs server-side so lookups are validated, rate-limited and same-origin only. */
export async function POST(req: Request) {
  const body = await guard(req, GeocodeBody, "geocode", 30);
  if (body instanceof Response) return body;
  if (!mapToken()) return jsonError(503, "Location search isn't configured on this server.");
  try {
    return Response.json({ places: await geocode(body.q) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[geocode]", e);
    return jsonError(502, "Location search failed. Try again.");
  }
}
