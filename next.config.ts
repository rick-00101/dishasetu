import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The scan route reads the bundled samples from disk at run time.
  outputFileTracingIncludes: { "/api/sarvam/scan": ["./data/samples/*"] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
