import { proposeIdeas } from "@/lib/engine";
import { guard, IdeasBody, jsonError, signIdea } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await guard(req, IdeasBody, "ideas", 10);
  if (body instanceof Response) return body;
  try {
    const ideas = await proposeIdeas(body.profile);
    // Sign each idea with the profile it was made for; /api/analyze rejects anything unsigned or altered.
    return Response.json(
      { ideas: ideas.map((idea) => ({ ...idea, sig: signIdea(body.profile, idea) })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[ideas]", e);
    return jsonError(502, "Couldn't generate ideas right now. Try again in a minute.");
  }
}
