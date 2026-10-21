import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  pageExtensions: ['ts', 'tsx', 'js', 'jsx']
  // No `env` block on purpose. Anything listed there is inlined into the
  // client bundle, which is fine for a public API key but not for
  // SPOTIFY_CLIENT_SECRET. Server code reads process.env directly.
}

export default nextConfig
