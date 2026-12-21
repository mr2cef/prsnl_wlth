import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (see Dockerfile).
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Agent instructions live in CLAUDE.md; Next would otherwise write AGENTS.md on every dev start.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        // The CSP needs a nonce per request and is set in src/proxy.ts. HSTS belongs to the
        // TLS proxy (Caddy), since the app also runs over plain http locally.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Same as frame-ancestors in the CSP, for browsers that only know this header
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
      {
        // The browser checks /sw.js for updates; it must never come from a stale cache.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/dcf", destination: "/stocks", permanent: true },
      { source: "/dcf/:ticker", destination: "/stocks/:ticker", permanent: true },
    ];
  },
};

export default nextConfig;
