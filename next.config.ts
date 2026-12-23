import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't advertise that the site runs on Next.js
  poweredByHeader: false,

  // Basic security headers sent with every page
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Stops browsers guessing file types (blocks some script tricks)
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Stops other sites embedding LendLoop in a frame (clickjacking)
          { key: "X-Frame-Options", value: "DENY" },
          // Only share the site name, not full page addresses, with other sites
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Turn off device features LendLoop never needs
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;