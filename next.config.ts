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
  // Performance optimizations for faster cloud builds
  experimental: {
    optimizePackageImports: ['@prisma/client'],
  },
  // Reduce bundle size and build time
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Optimize server-side build
      config.optimization.splitChunks = {
        chunks: 'all',
        cacheGroups: {
          default: false,
          vendors: false,
          // Bundle prisma separately to reduce build time
          prisma: {
            name: 'prisma',
            chunks: 'all',
            test: /[\\/]node_modules[\\/](@prisma|prisma)[\\/]/,
            enforce: true,
          },
        },
      };
    }
    return config;
  },
  // Speed up TypeScript compilation
  typescript: {
    // Skip type checking during build (can be done separately)
    ignoreBuildErrors: false,
  },
};

export default nextConfig;