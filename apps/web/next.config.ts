import type { NextConfig } from 'next';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

/**
 * Build ID baked into every production bundle.
 *
 * In development this is always "dev" — the update prompt's comparison returns
 * false when runningBuildId is "dev", so no spurious prompts during local work.
 *
 * In production we prefer the short git SHA so the ID is meaningful in logs.
 * If git is unavailable (CI without a full clone, Docker build cache, etc.)
 * we fall back to a millisecond timestamp which is always unique enough.
 */
const buildId: string =
  process.env.NODE_ENV === 'production'
    ? (() => {
        try {
          return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
        } catch {
          return String(Date.now());
        }
      })()
    : 'dev';

// Write the file the service worker refuses to cache and the update prompt fetches.
writeFileSync('./public/version.json', JSON.stringify({ buildId }, null, 2) + '\n');

/**
 * Static export. Next.js is used as a static SPA generator here, not as a server.
 *
 * With no server there is no RSC payload fetched over the network, so the well-documented
 * ".rsc / Vary header" service-worker trap largely evaporates: the Flight payloads become static
 * files precached alongside the JS chunks.
 *
 * What static export costs us (all deliberate): no cookies, rewrites, redirects, HEADERS,
 * middleware, ISR, Server Actions, or Route Handlers that read the Request. The `headers` loss is
 * the one that matters - `Cache-Control: no-store` on /sw.js has to move to host config. See
 * public/_headers for the Cloudflare Pages version.
 *
 * If you ever find yourself wanting Server Actions or middleware, treat it as a design smell:
 * you have drifted away from local-first.
 */
const nextConfig: NextConfig = {
  output: 'export',
  reactStrictMode: true,

  // Unambiguous /route/index.html mapping, which makes service-worker routing simple.
  trailingSlash: true,

  // Workspace packages ship TypeScript source.
  transpilePackages: ['@haltere/engine', '@haltere/exercise-db'],

  images: { unoptimized: true },

  env: {
    // Baked into the client bundle. The update prompt reads this to compare against
    // what the server is currently serving at /version.json.
    NEXT_PUBLIC_BUILD_ID: buildId,
  },
};

export default nextConfig;
