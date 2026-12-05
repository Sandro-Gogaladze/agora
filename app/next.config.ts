import path from "node:path";
import type { NextConfig } from "next";

/**
 * Agora marketing site: a fully static, front-end-only build.
 * `next build` writes plain HTML/CSS/JS to `out/`, which any static server can host.
 */
const nextConfig: NextConfig = {
  output: "export",
  // Emit `/merchants/index.html` instead of `/merchants.html` so any static server resolves clean URLs.
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    // This app is standalone inside a larger repo: keep Turbopack scoped to this folder.
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
