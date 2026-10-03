import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app opens on Rutina. "/" stays the entry point (it's the PWA's
  // start_url and, with no manifest id, its identity) and forwards there.
  // Not permanent, so changing the home page later isn't stuck in caches.
  redirects() {
    return [{ source: "/", destination: "/rutina", permanent: false }];
  },
};

export default nextConfig;
