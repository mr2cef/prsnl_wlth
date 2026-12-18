import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (see Dockerfile).
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async redirects() {
    return [
      { source: "/dcf", destination: "/stocks", permanent: true },
      { source: "/dcf/:ticker", destination: "/stocks/:ticker", permanent: true },
    ];
  },
};

export default nextConfig;
