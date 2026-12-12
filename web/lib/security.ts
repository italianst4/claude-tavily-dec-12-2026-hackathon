import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { CITY_IDS, cityById, inCity } from "./cities";
import type { Idea, Profile } from "./types";

/*
 * Security model (see README "Security"):
 * - API keys live only in server env; this module and engine.ts are server-only.
 * - Every POST must come from this site's own origin (Origin header check), carry JSON under 16 KB,
 *   and pass strict schemas (unknown fields rejected, lengths and numbers bounded).
 * - /api/analyze only accepts ideas this server generated: each idea is HMAC-signed together with the
 *   profile it was generated for, so the endpoint can't be used as an open Tavily/Claude proxy or fed
 *   arbitrary search terms.
 * - Per-IP rate limits protect the API budget (in-memory: fine for one instance, not a distributed limiter).
 * - Errors returned to the browser are generic; details are logged server-side only.
 */

const SECRET = process.env.SIGNING_SECRET || randomBytes(32).toString("hex"); // per-process if unset

export const ProfileSchema = z
  .object({
    skills: z.string().trim().min(3).max(600),
    interests: z.string().trim().max(300),
    budget_usd: z.number().int().min(0).max(1_000_000),
    hours_per_week: z.number().int().min(1).max(80),
    risk: z.string().trim().max(200),
    area: z.string().trim().max(100),
    city: z.enum(CITY_IDS).default("detroit"),
    location: z
      .object({ label: z.string().trim().min(1).max(200), lng: z.number(), lat: z.number() })
      .strict()
      .optional(),
  })
  .strict()
  // The searched spot must sit inside the chosen city's bounds.
  .refine((p) => !p.location || inCity(cityById(p.city), p.location.lng, p.location.lat), "Location must be in the chosen city");

export const IdeaTextBody = z.object({ profile: ProfileSchema, idea_text: z.string().trim().min(3).max(600) }).strict();
export const DetailsBody = z.object({ text: z.string().trim().min(3).max(600), city: z.enum(CITY_IDS).default("detroit") }).strict();
export const GeocodeBody = z.object({ q: z.string().trim().min(2).max(120), city: z.enum(CITY_IDS).default("detroit") }).strict();

export const IdeaSchema = z
  .object({
    name: z.string().max(120),
    category: z.string().max(60),
    format: z.string().max(60),
    why_fits: z.string().max(800),
    est_startup_cost_usd: z.number().min(0).max(10_000_000),
    fit: z.number().min(0).max(10),
  })
  .strict();

export const IdeasBody = z.object({ profile: ProfileSchema }).strict();
export const AnalyzeBody = z
  .object({ profile: ProfileSchema, idea: IdeaSchema, sig: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();

// Canonical JSON: zod's output keeps schema key order, so the same values always sign the same way.
const mac = (profile: Profile, idea: Idea) =>
  createHmac("sha256", SECRET)
    .update(JSON.stringify([ProfileSchema.parse(profile), IdeaSchema.parse(idea)]))
    .digest("hex");

export const signIdea = (profile: Profile, idea: Idea) => mac(profile, idea);

export function verifyIdea(profile: Profile, idea: Idea, sig: string): boolean {
  const expected = Buffer.from(mac(profile, idea), "hex");
  const given = Buffer.from(sig, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const hits = new Map<string, number[]>();
function rateLimited(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

export const jsonError = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Origin check + rate limit + size-capped JSON parse + schema validation. Returns parsed body or an error Response. */
export async function guard<T>(
  req: Request,
  schema: z.ZodType<T>,
  bucket: string,
  limitPerMin: number,
): Promise<T | Response> {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return jsonError(403, "Cross-origin requests are not allowed.");

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (rateLimited(`${bucket}:${ip}`, limitPerMin)) return jsonError(429, "Too many requests. Wait a minute and try again.");

  if (!(req.headers.get("content-type") || "").startsWith("application/json")) return jsonError(415, "Send JSON.");
  const text = await req.text();
  if (text.length > 16_384) return jsonError(413, "Request too large.");

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return jsonError(400, "Invalid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return jsonError(400, "Some fields are missing or too long. Check the form and try again.");
  return parsed.data;
}
