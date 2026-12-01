import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { Header } from '@/components/layout/Header'
import { PublicChrome } from '@/components/layout/PublicChrome'
import { StructuredData } from '@/components/seo'
import { Analytics } from '@vercel/analytics/react'
import { AnimatedBackground } from '@/components/ui/AnimatedBackground'
import { BrushCursor } from '@/components/ui/BrushCursor'
import { PortalTransition } from '@/components/walkthrough/PortalTransition'
import { InkRipple } from '@/components/ui/InkRipple'
import { SITE_CONFIG } from '@/lib/constants'
import { INTRO_SCRIPT } from '@/components/walkthrough/intro-script'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.siteUrl),
  title: {
    default: 'Mohammad Faiz Khan — AI / ML Engineer',
    template: '%s | Mohammad Faiz Khan',
  },
  description:
    'AI/ML engineer building LLM retrieval (hybrid-search RAG), reinforcement learning and computer vision systems. Internships at Accenture Strategy & Consulting, ONGC and Tenet Networks; co-inventor on a published patent application.',
  keywords: [
    'Mohammad Faiz Khan',
    'AI Engineer',
    'Machine Learning Engineer',
    'Generative AI Engineer',
    'LLM',
    'RAG',
    'LangChain',
    'PyTorch',
    'Python',
  ],
  authors: [{ name: 'Mohammad Faiz Khan', url: 'https://github.com/khan09faiz' }],
  creator: 'Mohammad Faiz Khan',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_CONFIG.siteUrl,
    siteName: 'Mohammad Faiz Khan Portfolio',
    title: 'Mohammad Faiz Khan — AI / ML Engineer',
    description: 'LLM retrieval, reinforcement learning and computer vision systems, built end to end.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Mohammad Faiz Khan - AI/ML Engineer',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Mohammad Faiz Khan — AI / ML Engineer',
    description: 'LLM retrieval, reinforcement learning and computer vision systems, built end to end.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/icon.png' },
      { url: '/favicon.ico' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // suppressHydrationWarning: the inline INTRO_SCRIPT sets data-intro on
    // <html> before React hydrates, which is intentional (it must run before
    // first paint). This only silences attribute diffs on this one element.
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Must run before first paint so a repeat view never flashes the intro. */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <StructuredData />
      </head>
      <body className="min-h-screen bg-background font-sans">
        <PublicChrome>
          <AnimatedBackground />
          <BrushCursor />
          <InkRipple />
          <Header />
          <PortalTransition />
        </PublicChrome>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
