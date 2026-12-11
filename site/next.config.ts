import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Next.js finds proxy.ts by this list. Leaving out ts and js keeps this site
  // from picking up the main app's src/proxy.ts one folder up.
  pageExtensions: ["tsx", "jsx"],
  cacheComponents: true,
  partialPrefetching: true,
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
