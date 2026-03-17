import type { NextConfig } from 'next';

/**
 * Next.js Configuration — aligned with aimr_front_end.
 *
 * Path-based routing (like aimr):
 * - Production: https://dev1.linqmd.com/clinic-bot/portal
 * - Local: http://localhost:3000/clinic-bot/portal
 *
 * basePath is always /clinic-bot/portal.
 * assetPrefix: when NEXT_PUBLIC_APP_URL is set (deploy), use absolute URL so HTML never
 *   emits root-relative /_next/... (which get 503 behind ALB). Local build uses path-only.
 */

const basePath = '/clinic-bot/portal';
const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
const assetPrefix = appUrl ? `${appUrl.replace(/\/$/, '')}${basePath}` : basePath;

const nextConfig: NextConfig = {
  basePath,
  assetPrefix,

  // Standalone server fixes basePath root 404 in Docker/production (same as aimr_front_end).
  output: 'standalone',

  trailingSlash: false,

  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'placehold.co', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'picsum.photos', port: '', pathname: '/**' },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://127.0.0.1:8000/api/:path*',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'geolocation=(self), microphone=(self)' }],
      },
    ];
  },
};

export default nextConfig;
