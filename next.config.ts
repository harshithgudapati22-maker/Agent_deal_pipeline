import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per user and per request (cookies, demo clock), so the
  // Cache Components model adds nothing here. See deliverables/DECISION_LOG.md.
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
