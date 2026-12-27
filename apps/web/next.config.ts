import type { NextConfig } from 'next';
import { assertDeploymentMatches } from '../../packages/shared/src/deployment-env';

assertDeploymentMatches(
  process.env['VERCEL_ENV'],
  process.env['NEXT_PUBLIC_APP_ENV'],
  'NEXT_PUBLIC_',
);

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  // The repository has its own instructions for AI agents, so Next.js does not generate more.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // The project site shows the documents in `docs`. They are read as text, during the build.
  turbopack: { rules: { '*.md': { type: 'raw' } } },
  transpilePackages: ['@repo/server', '@repo/shared', '@repo/ui'],
  headers: () =>
    Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
      // The API has no pages, so nothing in its answers may run. The policy of a page is in `proxy.ts`.
      {
        source: '/api/:path+',
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'" },
        ],
      },
    ]),
};

export default config;
