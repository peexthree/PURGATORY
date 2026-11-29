import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Keep node:sqlite externalized on the Node.js server runtime
  serverExternalPackages: [],
};

export default nextConfig;
