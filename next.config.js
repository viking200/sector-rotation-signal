/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    if (process.env.NEXT_PUBLIC_DATA_SOURCE !== "api") return [];
    const base = process.env.API_BASE_URL || "http://127.0.0.1:8000";
    return [{ source: "/api/:path*", destination: `${base}/api/:path*` }];
  },
};

module.exports = nextConfig;
