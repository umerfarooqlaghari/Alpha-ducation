import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Off because pages fail on Cloudflare Workers with it: https://github.com/opennextjs/opennextjs-cloudflare/pull/1318
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
