import type { NextConfig } from 'next';

// In Docker / Coolify the browser calls the frontend's own /api, and Next forwards it to the backend
// container (one domain, no CORS). Locally NEXT_PUBLIC_API_URL usually points straight at :4000 instead.
const backend = process.env.BACKEND_INTERNAL_URL || 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A second build folder lets the UI tests run against a test backend without touching the normal build.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
