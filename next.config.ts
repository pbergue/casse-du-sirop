import type { NextConfig } from 'next'

const config: NextConfig = {
  // Les images sont hors de public/ : elles passent par une route qui vérifie le droit de les voir.
  outputFileTracingIncludes: { '/api/joueur/**': ['./prive/*.webp'] },
  async headers() {
    // L'adresse d'un joueur contient son token : jamais d'indexation, jamais de referer.
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ],
    }]
  },
}
export default config
