"use client";

import { useEffect, useRef } from "react";
import type { Place } from "@/lib/types";

/** While the analysis runs: fly to the founder's spot with a pulsing search radius. */
export default function SearchMap({ token, center }: { token: string; center: Place }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: any;
    let cancelled = false;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (cancelled || !el.current) return;
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({ container: el.current, style: "mapbox://styles/mapbox/light-v11", center: [center.lng, center.lat], zoom: 10.5, interactive: false });
      const dot = document.createElement("div");
      dot.className = "pulse";
      new mapboxgl.Marker({ element: dot }).setLngLat([center.lng, center.lat]).addTo(map);
      map.on("load", () => map.flyTo({ center: [center.lng, center.lat], zoom: 13.2, duration: 4000, essential: true }));
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [token, center]);
  return <div ref={el} style={{ height: "100%", minHeight: 320, borderRadius: 20, overflow: "hidden" }} />;
}
