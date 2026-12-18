import type { NextConfig } from "next";

const apiOrigin = (process.env.API_ORIGIN || "http://127.0.0.1:5000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  // Vercel routes /api to the separate Express service.
  ...(process.env.VERCEL === "1"
    ? { output: "export" }
    : {
        async rewrites() {
          return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
        },
      }),
};

export default nextConfig;
