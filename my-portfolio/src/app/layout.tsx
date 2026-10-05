import type { Metadata } from 'next'
import { Inter_Tight, JetBrains_Mono } from 'next/font/google'
import AudioToggle from '@/components/animations/AudioToggle'
import './globals.css'

/*
 * One sans, one mono. Inter Tight is the closest widely-available face to SF
 * Pro Display, and it carries both roles -- display and text -- the way Apple
 * uses a single family at different weights and optical sizes. The previous
 * display face was Bowlby One SC, a fat poster font, which is the single most
 * un-Apple choice the old stack made.
 */
const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: "Darian Wong",
  description: "Data Engineer & Fullstack Developer",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body
        className={`${interTight.variable} ${jetbrainsMono.variable} ${interTight.className}`}
        style={{ ['--font-display' as string]: 'var(--font-sans)' }}
      >
        {children}
        <AudioToggle />
      </body>
    </html>
  )
}
