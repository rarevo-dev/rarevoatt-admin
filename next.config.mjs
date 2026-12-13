/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  async rewrites() {
    // In production, Caddy routes /api and /ws to the backend. In dev, proxy here.
    return process.env.NODE_ENV === 'development' ? [{ source: '/api/:path*', destination: 'http://localhost:4000/api/:path*' }] : [];
  },
};
