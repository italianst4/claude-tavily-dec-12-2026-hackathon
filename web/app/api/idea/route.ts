import { structureIdea } from "@/lib/engine";
import { guard, IdeaTextBody, jsonError, signIdea } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The founder's own idea -> structured by Claude -> HMAC-signed, so /api/analyze runs only server-structured ideas. */
export async function POST(req: Request) {
  const body = await guard(req, IdeaTextBody, "ideas", 10);
  if (body instanceof Response) return body;
  try {
    const idea = await structureIdea(body.profile, body.idea_text);
    return Response.json({ idea: { ...idea, sig: signIdea(body.profile, idea) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[idea]", e);
    return jsonError(502, "Couldn't read your idea right now. Try again in a minute.");
  }
}
