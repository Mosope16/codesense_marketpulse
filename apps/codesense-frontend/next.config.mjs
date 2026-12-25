const apiProxyTarget = (process.env.API_PROXY_TARGET || 'http://localhost:8000').replace(/\/$/, '');

/** @type {(phase: string, context: { dev: boolean }) => import('next').NextConfig} */
const nextConfig = (_phase, { dev }) => ({
  reactStrictMode: true,
  output: 'standalone',
  distDir: dev ? '.next-dev' : '.next',
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiProxyTarget}/api/v1/:path*`,
      },
    ];
  },
});

export default nextConfig;