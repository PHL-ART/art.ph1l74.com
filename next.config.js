/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  images: {
    remotePatterns: [...new Set(['firsts3.ru', process.env.S3_ENDPOINT].filter(Boolean))]
      .map(hostname => ({ protocol: 'https', hostname, pathname: '/**' })),
  },
}

module.exports = nextConfig
