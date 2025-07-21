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
  // Optimize for low memory usage
  experimental: {
    // Reduce memory usage during build
    workerThreads: false,
    cpus: 1,
  },
  // Webpack optimization for low RAM
  webpack: (config, { dev, isServer }) => {
    // Reduce memory usage
    config.optimization = {
      ...config.optimization,
      minimize: !dev,
      splitChunks: {
        chunks: 'async',
        minSize: 20000,
        maxSize: 244000,
        cacheGroups: {
          default: {
            minChunks: 2,
            priority: -20,
            reuseExistingChunk: true,
          },
          vendor: {
            test: /[\\/]node_modules[\\/]/,
            name: 'vendors',
            priority: -10,
            chunks: 'all',
            maxSize: 244000,
          },
        },
      },
    };

    // Limit memory usage
    config.stats = 'errors-warnings';
    
    // Disable source maps in production to save memory
    if (!dev) {
      config.devtool = false;
    }

    return config;
  },
  // Disable telemetry to save memory
  telemetry: false,
  // Use standalone output for smaller builds
  output: 'standalone',
};

export default nextConfig;