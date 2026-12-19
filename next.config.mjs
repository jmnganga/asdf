const isAndroidBuild = process.env.BUILD_TARGET === 'android'

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  ...(isAndroidBuild
    ? { output: 'export', distDir: '.next-android' }
    : {
        async headers() {
          return [
            {
              source: '/:path*',
              headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
                { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
              ],
            },
            {
              source: '/sw.js',
              headers: [{ key: 'Cache-Control', value: 'no-cache' }],
            },
          ]
        },
      }),
}

export default nextConfig
