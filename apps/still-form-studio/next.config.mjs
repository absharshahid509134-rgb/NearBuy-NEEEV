/** @type {import('next').NextConfig} */
const nextConfig = {
  // No DB or provider secrets are needed at build time: DB-backed pages are
  // force-dynamic and providers fail closed when unconfigured.
  experimental: {},
};
export default nextConfig;
