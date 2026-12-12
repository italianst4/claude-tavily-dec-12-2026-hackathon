import { analyze } from "@/lib/engine";
import { saveAnalysis, sessionUser } from "@/lib/db";
import { AnalyzeBody, guard, jsonError, verifyIdea } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Streams NDJSON: {"log"} lines as Tavily and Claude work, then {"result"} or a generic {"error"}. */
export async function POST(req: Request) {
  const body = await guard(req, AnalyzeBody, "analyze", 4); // each run costs ~14 Tavily calls + 1-2 Claude calls
  if (body instanceof Response) return body;
  const { profile, idea, sig } = body;
  if (!verifyIdea(profile, idea, sig)) return jsonError(403, "That idea wasn't generated for this profile. Run step 1 again.");

  const user = sessionUser(req);
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        const result = await analyze(profile, idea, (m) => send({ log: m }));
        if (user) {
          try { saveAnalysis(user.id, result); } catch (e) { console.error("[save]", e); } // a failed save never hides the result
        }
        send({ result });
      } catch (e) {
        console.error("[analyze]", e);
        send({ error: "The Detroit analysis failed. Try again in a minute." });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
