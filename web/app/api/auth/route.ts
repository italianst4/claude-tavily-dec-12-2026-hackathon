import { z } from "zod";
import { createUser, endSession, login, sessionUser, startSession } from "@/lib/db";
import { guard, jsonError } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Creds = { email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(8).max(200) };
const AuthBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signup"), ...Creds }).strict(),
  z.object({ action: z.literal("login"), ...Creds }).strict(),
  z.object({ action: z.literal("logout") }).strict(),
]);

const withCookie = (body: unknown, cookie: string) =>
  Response.json(body, { headers: { "Set-Cookie": cookie, "Cache-Control": "no-store" } });

/** POST {action: "signup" | "login", email, password} or {action: "logout"}. */
export async function POST(req: Request) {
  const body = await guard(req, AuthBody, "auth", 10);
  if (body instanceof Response) return body;
  if (body.action === "logout") return withCookie({ user: null }, endSession(req));

  const id = body.action === "signup" ? createUser(body.email, body.password) : login(body.email, body.password);
  if (!id) return jsonError(body.action === "signup" ? 409 : 401,
    body.action === "signup" ? "Couldn't create that account. Try signing in instead." : "Wrong email or password.");
  return withCookie({ user: { email: body.email } }, startSession(id));
}

/** GET: who is signed in. */
export async function GET(req: Request) {
  const u = sessionUser(req);
  return Response.json({ user: u ? { email: u.email } : null }, { headers: { "Cache-Control": "no-store" } });
}
