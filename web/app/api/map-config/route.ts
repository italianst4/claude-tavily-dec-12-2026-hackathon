import { mapToken } from "@/lib/mapbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The map needs a Mapbox token in the browser. Only a public (pk.) token is ever returned, never a secret
 * (sk.) one; restrict it to this site's URLs in the Mapbox dashboard.
 */
export async function GET() {
  return Response.json({ token: mapToken() || null }, { headers: { "Cache-Control": "no-store" } });
}
