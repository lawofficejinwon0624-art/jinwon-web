import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep per-article metadata in the initial <head>, including for HTML-only
  // crawlers. The page may wait for metadata rather than stream it into <body>.
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    '/columns/*/card.png': ['./assets/*.ttf', './assets/*.png', './public/images/columns/*'],
  },
};

export default nextConfig;
