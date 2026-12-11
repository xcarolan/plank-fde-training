import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite loads its WASM and data files from disk, so it can't be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Policy pages read their Markdown from disk, so ship those files with them.
  outputFileTracingIncludes: {
    "/policies": ["./content/policies/**/*"],
    "/policies/*": ["./content/policies/**/*"],
  },
  async redirects() {
    // Settings moved into the admin console; keep old links and bookmarks working.
    return [
      { source: "/settings", destination: "/admin/settings", permanent: true },
    ];
  },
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
