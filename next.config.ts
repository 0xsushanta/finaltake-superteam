import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: ["pg", "redis", "ws"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
