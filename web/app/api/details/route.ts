import { extractDetails } from "@/lib/engine";
import { DetailsBody, guard, jsonError } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Founder's description (typed or spoken) -> Claude -> checklist answers. Same-origin, size-capped, rate-limited. */
export async function POST(req: Request) {
  const body = await guard(req, DetailsBody, "details", 30);
  if (body instanceof Response) return body;
  try {
    return Response.json({ details: await extractDetails(body.text, body.city) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[details]", e);
    return jsonError(502, "Couldn't read your description right now.");
  }
}
