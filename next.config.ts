import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (see Dockerfile).
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Agent instructions live in CLAUDE.md; Next would otherwise write AGENTS.md on every dev start.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    // The browser checks /sw.js for updates; it must never come from a stale cache.
    return [
      {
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
