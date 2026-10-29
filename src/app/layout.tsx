import type { Metadata } from 'next'
import localFont from 'next/font/local'
import '../styles/globals.css'
import { Navbar, Footer } from '@/components/common'
import ReactQueryProvider from './query-client'

const geistSans = localFont({
  src: '../styles/fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900'
})
const geistMono = localFont({
  src: '../styles/fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900'
})

export const metadata: Metadata = {
  title: 'StarChart',
  description:
    'Navigate the Last.fm global, country and genre charts: artist reach, popularity and catalog depth.'
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}
      >
        <ReactQueryProvider>
          <Navbar />
          <main className="flex-grow">{children}</main>
          <Footer />
        </ReactQueryProvider>
      </body>
    </html>
  )
}
