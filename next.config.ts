import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Logos de hasta 2 MB, más el resto del formulario.
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
