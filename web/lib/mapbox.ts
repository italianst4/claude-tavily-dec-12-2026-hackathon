import "server-only";
import path from "node:path";
import type { Competitor, Place, PlacePoint } from "./types";

// City of Detroit bounding box (lng/lat). Searches and locations outside it are refused.
export const DETROIT_BBOX = [-83.2878, 42.2554, -82.9105, 42.4502] as const;
export const inDetroit = (lng: number, lat: number) =>
  lng >= DETROIT_BBOX[0] && lng <= DETROIT_BBOX[2] && lat >= DETROIT_BBOX[1] && lat <= DETROIT_BBOX[3];

function token(): string {
  if (!process.env.MAPBOX_TOKEN) {
    try { process.loadEnvFile(path.resolve(process.cwd(), "..", ".env")); } catch { /* optional */ }
  }
  return process.env.MAPBOX_TOKEN || "";
}
/** Only public (pk.) tokens are used, since the same token is handed to the browser for map tiles. */
export const mapToken = () => (token().startsWith("pk.") ? token() : "");

async function mb(url: string, params: Record<string, string>): Promise<any> {
  const u = new URL(url);
  u.search = new URLSearchParams({ ...params, access_token: mapToken() }).toString();
  const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Mapbox ${new URL(url).pathname} ${r.status}`);
  return r.json();
}

/** Forward geocoding, bounded to Detroit. */
export async function geocode(q: string): Promise<Place[]> {
  const j = await mb("https://api.mapbox.com/search/geocode/v6/forward", {
    q, bbox: DETROIT_BBOX.join(","), proximity: "-83.0458,42.3314", country: "us", limit: "5",
    types: "address,street,neighborhood,locality,postcode",
  });
  return (j.features || [])
    .map((f: any) => ({
      label: String(f.properties?.full_address || f.properties?.name || "").slice(0, 200),
      lng: Number(f.geometry?.coordinates?.[0]),
      lat: Number(f.geometry?.coordinates?.[1]),
    }))
    .filter((p: Place) => p.label && inDetroit(p.lng, p.lat));
}

async function neighborhoodAt(lng: number, lat: number): Promise<string | null> {
  const j = await mb("https://api.mapbox.com/search/geocode/v6/reverse", {
    longitude: String(lng), latitude: String(lat), types: "neighborhood",
  });
  return j.features?.[0]?.properties?.name ?? null;
}

/** The searched spot's neighborhood plus its nearest neighbors: reverse-geocode a ring of points about 1.2 mi out. */
export async function nearbyNeighborhoods(lng: number, lat: number, max = 5): Promise<PlacePoint[]> {
  const d = 0.018;
  const ring = [[0, 0], [0, d], [0, -d], [d * 1.35, 0], [-d * 1.35, 0], [d, d], [-d, -d], [d, -d], [-d, d]];
  const pts = ring.map(([x, y]) => [lng + x, lat + y]).filter(([x, y]) => inDetroit(x, y));
  const names = await Promise.all(pts.map(([x, y]) => neighborhoodAt(x, y).catch(() => null)));
  const seen = new Set<string>();
  const out: PlacePoint[] = [];
  names.forEach((n, i) => {
    if (n && !seen.has(n) && out.length < max) {
      seen.add(n);
      out.push({ name: n, lng: pts[i][0], lat: pts[i][1] });
    }
  });
  return out;
}

/** Real nearby businesses in the idea's category (Mapbox Search Box POI search), with coordinates for map pins. */
export async function nearbyCompetitors(category: string, lng: number, lat: number): Promise<Competitor[]> {
  const j = await mb("https://api.mapbox.com/search/searchbox/v1/forward", {
    q: category, proximity: `${lng},${lat}`, bbox: DETROIT_BBOX.join(","), types: "poi", limit: "10", country: "us",
  });
  return (j.features || []).map((f: any) => ({
    name: String(f.properties?.name || "").slice(0, 120),
    address: String(f.properties?.full_address || f.properties?.address || "").slice(0, 200),
    category: (f.properties?.poi_category || []).slice(0, 3).join(", ").slice(0, 120),
    lng: Number(f.geometry?.coordinates?.[0]),
    lat: Number(f.geometry?.coordinates?.[1]),
  })).filter((c: Competitor) => c.name && inDetroit(c.lng, c.lat));
}
