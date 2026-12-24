import path from "node:path";
import type { NextConfig } from "next";

const allowedDevOrigins = process.env.VEYRA_DEV_ORIGIN ? [process.env.VEYRA_DEV_ORIGIN] : [];
const workspaceRoot = path.join(process.cwd(), "../..");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: workspaceRoot,
  // Turbopack is the default bundler in Next.js 16. Point it at the workspace
  // root so it can resolve and transpile the workspace packages below.
  turbopack: {
    root: workspaceRoot
  },
  transpilePackages: [
    "@veyra/ai",
    "@veyra/api",
    "@veyra/auth",
    "@veyra/contracts",
    "@veyra/core",
    "@veyra/database",
    "@veyra/integrations",
    "@veyra/ui"
  ],
  // PGlite ships WebAssembly and reads its own files; keep it external to the
  // server bundle. Production connects to PostgreSQL through `pg`. Turbopack
  // honours this list, so no custom bundler hook is needed.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  ...(allowedDevOrigins.length > 0
    ? {
        allowedDevOrigins,
        experimental: { serverActions: { allowedOrigins: allowedDevOrigins } }
      }
    : {}),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()"
          }
        ]
      }
    ];
  },
  // The Playwright suite points this at a separate directory so it can run
  // beside a developer's dev server without sharing the Next.js dev lock.
  distDir: process.env.VEYRA_DIST_DIR ?? ".next"
};

export default nextConfig;
