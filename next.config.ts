import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/help",
        destination: "/help-center",
        permanent: false,
      },
      {
        source: "/privacy-policy",
        destination: "/privacy",
        permanent: false,
      },
      {
        source: "/terms-of-service",
        destination: "/terms",
        permanent: false,
      },
      {
        source: "/cookie-policy",
        destination: "/cookies",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
