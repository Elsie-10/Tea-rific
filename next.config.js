/** @type {import('next').NextConfig} */
const nextConfig = {
  // Output standalone directory for optimized, secure Docker containers
  output: "standalone",

  // Disable X-Powered-By header to prevent technology fingerprinting
  poweredByHeader: false,

  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [],
  },

  // Security HTTP Headers to protect against common web vulnerabilities
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Prevent MIME-type sniffing
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // Prevent Clickjacking (framing by external sites)
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          // Restrict browser features & sensors
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(self)",
          },
          // Control referrer information sent in headers
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // Force HTTPS in production
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          // DNS prefetch control
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
