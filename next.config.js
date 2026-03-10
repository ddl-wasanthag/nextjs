/** @type {import('next').NextConfig} */

// DOMINO_RUN_HOST_PATH is injected by Domino at runtime and read here at build time.
// Example value: "/modelproducts/abc123def456" or "/appname"
//
// Strip any trailing slash so Next.js basePath is always in the form:
//   ""          (running at root, no base path)
//   "/somepath" (running under a sub-path)
const rawBasePath = process.env.DOMINO_RUN_HOST_PATH || "";
const basePath = rawBasePath.replace(/\/$/, "");

const nextConfig = {
  // basePath prefixes all routes and asset references.
  // Must match the sub-path at which Nginx exposes the app.
  basePath,

  // assetPrefix ensures _next/static/* assets are fetched from the correct path.
  // Required when serving behind a reverse proxy at a sub-path.
  assetPrefix: basePath,

  // Domino's sidecar strips the base path, so Nginx re-adds it with a trailing slash.
  // e.g. GET / → proxied to GET /basepath/
  // With trailingSlash: true, Next.js serves /basepath/ directly instead of
  // 308 redirecting to /basepath (which causes an infinite redirect loop).
  trailingSlash: true,

  // Ensures environment variable is available inside the app at runtime
  // (e.g. for constructing absolute URLs in server components).
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

module.exports = nextConfig;
