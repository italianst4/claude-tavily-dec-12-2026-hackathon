import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

// Tight CSP: this origin plus Mapbox's map-tile hosts. The page never talks to Tavily or Anthropic directly.
// 'unsafe-inline' scripts are needed for Next's hydration without a nonce; 'unsafe-eval' and ws: only in dev.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://api.mapbox.com",
  "worker-src blob:",
  "child-src blob:",
  "font-src 'self'",
  // Mapbox only: map tiles, styles and fonts for the map (geocoding and POI search go through our own API).
  `connect-src 'self' https://api.mapbox.com https://*.tiles.mapbox.com https://events.mapbox.com${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default config;
