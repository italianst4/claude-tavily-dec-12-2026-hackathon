"use client";

import { useEffect, useRef } from "react";
import type { AnalysisResult } from "@/lib/types";

/** Mapbox map: searched spot, scored neighborhoods (labelled with their match) and nearby competitors from Mapbox POIs. */
export default function ResultMap({ result, token }: { result: AnalysisResult; token: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: any;
    let cancelled = false;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (cancelled || !el.current) return;
      mapboxgl.accessToken = token;
      const { center, neighborhoods } = result.map;
      const comps = result.evidence.competitors || [];
      map = new mapboxgl.Map({
        container: el.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: center ? [center.lng, center.lat] : [-82.98, 42.38],
        zoom: 12.5,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }));
      const bounds = new mapboxgl.LngLatBounds();
      const dot = (bg: string, fg: string, text: string, size: number) => {
        const d = document.createElement("div");
        d.textContent = text; // never innerHTML: names come from the web
        Object.assign(d.style, {
          background: bg, color: fg, borderRadius: "999px", border: "2px solid #0d0d0d", minWidth: `${size}px`,
          height: `${size}px`, display: "flex", alignItems: "center", justifyContent: "center", font: "700 13px Inter, sans-serif",
          padding: text ? "0 8px" : "0", boxSizing: "border-box", cursor: "pointer",
        });
        return d;
      };
      const totals = new Map(result.scores.neighborhoods.map((n) => [n.name, n.total]));
      for (const n of neighborhoods) {
        const t = totals.get(n.name);
        new mapboxgl.Marker({ element: dot("#b8f5d0", "#0d0d0d", `${n.name}${t ? ` · ${t}` : ""}`, 28) })
          .setLngLat([n.lng, n.lat]).addTo(map);
        bounds.extend([n.lng, n.lat]);
      }
      for (const c of comps) {
        new mapboxgl.Marker({ element: dot("#0d0d0d", "#fff", "", 14) })
          .setLngLat([c.lng, c.lat])
          .setPopup(new mapboxgl.Popup({ offset: 10 }).setText(`${c.name}${c.address ? ` · ${c.address}` : ""}`))
          .addTo(map);
        bounds.extend([c.lng, c.lat]);
      }
      if (center) {
        new mapboxgl.Marker({ color: "#0d0d0d" }).setLngLat([center.lng, center.lat])
          .setPopup(new mapboxgl.Popup({ offset: 24 }).setText(center.label)).addTo(map);
        bounds.extend([center.lng, center.lat]);
      }
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 0 });
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [result, token]);

  return <div ref={el} style={{ height: 420, borderRadius: 14, border: "1.5px solid #0d0d0d", overflow: "hidden" }} />;
}
