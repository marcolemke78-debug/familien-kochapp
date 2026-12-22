import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Wichtig: cacheComponents und partialPrefetching NICHT einschalten (Worker hängt, HTTP 500)
const nextConfig: NextConfig = {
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

// Stellt bei `next dev` die Cloudflare-Bindings (D1) lokal bereit
initOpenNextCloudflareForDev();
