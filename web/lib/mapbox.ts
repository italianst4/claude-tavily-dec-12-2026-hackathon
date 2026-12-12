import "server-only";
import path from "node:path";
import { inCity, type City } from "./cities";
import type { Competitor, Place, PlacePoint } from "./types";

// Every search is bounded to the chosen city's box (lib/cities.ts); results outside it are dropped.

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

/** Forward geocoding, bounded to the chosen city. */
export async function geocode(q: string, city: City): Promise<Place[]> {
  const j = await mb("https://api.mapbox.com/search/geocode/v6/forward", {
    q, bbox: city.bbox.join(","), proximity: city.center.join(","), country: "us", limit: "5",
    types: "address,street,neighborhood,locality,postcode",
  });
  return (j.features || [])
    .map((f: any) => ({
      label: String(f.properties?.full_address || f.properties?.name || "").slice(0, 200),
      lng: Number(f.geometry?.coordinates?.[0]),
      lat: Number(f.geometry?.coordinates?.[1]),
    }))
    .filter((p: Place) => p.label && inCity(city, p.lng, p.lat));
}

async function neighborhoodAt(lng: number, lat: number): Promise<string | null> {
  const j = await mb("https://api.mapbox.com/search/geocode/v6/reverse", {
    longitude: String(lng), latitude: String(lat), types: "neighborhood",
  });
  return j.features?.[0]?.properties?.name ?? null;
}

/** The searched spot's neighborhood plus its nearest neighbors: reverse-geocode a ring of points about 1.2 mi out. */
export async function nearbyNeighborhoods(city: City, lng: number, lat: number, max = 5): Promise<PlacePoint[]> {
  const d = 0.018;
  const ring = [[0, 0], [0, d], [0, -d], [d * 1.35, 0], [-d * 1.35, 0], [d, d], [-d, -d], [d, -d], [-d, d]];
  const pts = ring.map(([x, y]) => [lng + x, lat + y]).filter(([x, y]) => inCity(city, x, y));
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
export async function nearbyCompetitors(city: City, category: string, lng: number, lat: number): Promise<Competitor[]> {
  const j = await mb("https://api.mapbox.com/search/searchbox/v1/forward", {
    q: category, proximity: `${lng},${lat}`, bbox: city.bbox.join(","), types: "poi", limit: "10", country: "us",
  });
  return (j.features || []).map((f: any) => ({
    name: String(f.properties?.name || "").slice(0, 120),
    address: String(f.properties?.full_address || f.properties?.address || "").slice(0, 200),
    category: (f.properties?.poi_category || []).slice(0, 3).join(", ").slice(0, 120),
    lng: Number(f.geometry?.coordinates?.[0]),
    lat: Number(f.geometry?.coordinates?.[1]),
  })).filter((c: Competitor) => c.name && inCity(city, c.lng, c.lat));
}
