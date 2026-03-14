import React from "react"
import type { Metadata } from 'next'
import { Inter, Geist_Mono } from 'next/font/google'
import Script from 'next/script'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const _inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const _geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: 'Novalo - Your Personal AI Operating System',
  description: 'A calm, focused dashboard with AI agents for reading, investing, and fitness. Built for ambitious students and builders.',
  generator: 'Novalo',
  metadataBase: new URL('https://novalo.app'),
  manifest: '/manifest.json',
  openGraph: {
    title: 'Novalo - Your Personal AI Operating System',
    description: 'Personal AI agents for reading, investing, and fitness.',
    url: 'https://novalo.app',
    siteName: 'Novalo',
    type: 'website',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Novalo' }],
  },
  twitter: {
    card: 'summary',
    title: 'Novalo - Your Personal AI Operating System',
    description: 'Personal AI agents for reading, investing, and fitness.',
    images: ['/icon-512.png'],
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const collectorEnabled = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === 'true'
  const collectorOrigin = process.env.NEXT_PUBLIC_ANALYTICS_COLLECTOR_ORIGIN || 'https://collector.pmogrelia.dev'
  const collectorSrc = `${collectorOrigin}/collector.js`
  const allowedOrigins = process.env.NEXT_PUBLIC_ANALYTICS_ALLOWED_ORIGINS || 'https://test.pmogrelia.dev'
  const appSurface = process.env.NEXT_PUBLIC_ANALYTICS_APP_SURFACE || 'novalo'
  const sampleRateRaw = Number(process.env.NEXT_PUBLIC_ANALYTICS_SAMPLE_RATE || '1')
  const sampleRate = Number.isFinite(sampleRateRaw) ? Math.min(1, Math.max(0, sampleRateRaw)) : 1

  const collectorConfig = {
    endpoint: `${collectorOrigin}/log`,
    app: appSurface,
    sampleRate,
    debug: process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === 'true',
    allowedOrigins,
  }

  return (
    <html lang="en">
      <body className={`font-sans antialiased`}>
        {children}
        {collectorEnabled ? (
          <>
            <Script
              id="novalo-collector-config"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `window.__COLLECTOR_CONFIG = ${JSON.stringify(collectorConfig)};`,
              }}
            />
            <Script src={collectorSrc} strategy="afterInteractive" crossOrigin="anonymous" />
          </>
        ) : null}
        <Analytics />
      </body>
    </html>
  )
}
