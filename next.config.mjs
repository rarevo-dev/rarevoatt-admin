/** @type {import('next').NextConfig} */
// The employee web app (Flutter PWA) is served by its own container at /app; this site forwards to it,
// so it shares the domain (needed for Face ID passkeys and the API) without changing the HTTPS proxy.
const PWA = process.env.PWA_ORIGIN || (process.env.NODE_ENV === 'development' ? 'http://localhost:3200' : 'http://pwa');
export default {
  output: 'standalone',
  skipTrailingSlashRedirect: true, // /app/ must keep its slash (web app base path)
  async redirects() {
    return [{ source: '/app', destination: '/app/', permanent: false }];
  },
  async rewrites() {
    const pwa = [{ source: '/app/', destination: `${PWA}/app/` }, { source: '/app/:path*', destination: `${PWA}/app/:path*` }];
    // In production, Caddy routes /api and /ws to the backend. In dev, proxy here.
    return process.env.NODE_ENV === 'development' ? [{ source: '/api/:path*', destination: 'http://localhost:4000/api/:path*' }, ...pwa] : pwa;
  },
};
