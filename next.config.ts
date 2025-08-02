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
  // Reduce memory usage during build
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      // Disable source maps for production to save memory
      config.devtool = false;
      
      config.optimization = {
        ...config.optimization,
        // Reduce memory usage
        minimize: true,
        splitChunks: {
          chunks: 'all',
          minSize: 20000,
          maxSize: 244000, // Smaller chunks
          cacheGroups: {
            vendor: {
              test: /[\\/]node_modules[\\/]/,
              name: 'vendors',
              chunks: 'all',
              priority: 10,
              maxSize: 200000,
            },
            xlsx: {
              test: /[\\/]node_modules[\\/]xlsx[\\/]/,
              name: 'xlsx',
              chunks: 'all',
              priority: 20,
            },
            aws: {
              test: /[\\/]node_modules[\\/]@aws-sdk[\\/]/,
              name: 'aws-sdk',
              chunks: 'all',
              priority: 20,
            },
          },
        },
      };
      
      // Reduce concurrent processing
      config.parallelism = 1;
    }
    return config;
  },
};

export default nextConfig;