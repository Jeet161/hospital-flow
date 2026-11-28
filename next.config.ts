import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  reactStrictMode: true,
  serverExternalPackages: ["ws", "bufferutil", "utf-8-validate", "@neondatabase/serverless", "@prisma/adapter-neon", "@prisma/client", "bcryptjs"],
};

export default nextConfig;
