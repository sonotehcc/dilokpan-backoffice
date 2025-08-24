import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'dilokpan.sgp1.digitaloceanspaces.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  // Performance optimizations for build
  experimental: {
    optimizePackageImports: ['@heroicons/react', 'react-hot-toast']
  },
};

export default nextConfig;