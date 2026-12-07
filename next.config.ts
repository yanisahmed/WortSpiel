import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    // Linting runs as its own CI step (`npm run lint`).
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
