import type { NextConfig } from "next";

const config: NextConfig = {
  // The tests build into their own folder, so they never disturb a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  // The free host has little memory, so there each page is loaded when it is first opened.
  experimental: { preloadEntriesOnStart: !process.env.TEAM_PASSWORD },
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "microphone=(self), geolocation=(self), camera=(self)" },
        ],
      },
    ];
  },
};

export default config;
