import type { Metadata, Viewport } from 'next'
import '@fontsource/alfa-slab-one'
import '@fontsource-variable/archivo'
import './globals.css'

export const metadata: Metadata = {
  title: "Le Casse du sirop d'érable",
  description: "Une enquête entre amis.",
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#8a3f06' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body>{children}</body></html>
}
