import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
// npm workspaces hoist dependencies (including `next`) to the monorepo root's
// node_modules, so Turbopack must use the repo root as its workspace root.
const workspaceRoot = path.resolve(frontendRoot, "../../..");
const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "");

const nextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    root: workspaceRoot,
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.discordapp.com" }],
  },
  async rewrites() {
    if ((process.env.VERCEL || process.env.NETLIFY) && !backendUrl) {
      throw new Error("Configure BACKEND_URL com a URL pública do backend no provedor do frontend.");
    }
    if (!backendUrl) return [];
    return ["/api/:path*", "/auth/:path*", "/emojis-bot/:path*"].map((source) => ({
      source,
      destination: `${backendUrl}${source}`,
    }));
  },
};

export default nextConfig;
