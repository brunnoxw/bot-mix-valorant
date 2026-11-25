import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "");

const nextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    root: frontendRoot,
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.discordapp.com" }],
  },
  async rewrites() {
    if (process.env.VERCEL && !backendUrl) {
      throw new Error("Configure BACKEND_URL na Vercel com a URL pública do backend.");
    }
    if (!backendUrl) return [];
    return ["/api/:path*", "/auth/:path*", "/emojis-bot/:path*"].map((source) => ({
      source,
      destination: `${backendUrl}${source}`,
    }));
  },
};

export default nextConfig;
