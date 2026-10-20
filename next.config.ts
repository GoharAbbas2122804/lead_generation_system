import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/leads',
        destination: '/dashboard/leads',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
