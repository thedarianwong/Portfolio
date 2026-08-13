import type { Metadata } from 'next'
import { Bowlby_One_SC, Inter_Tight, JetBrains_Mono, Fraunces } from 'next/font/google'
import ShaderBackground from '@/components/animations/ShaderBackground'
import ReticleCursor from '@/components/animations/ReticleCursor'
import RouteTransition from '@/components/layout/RouteTransition'
import './globals.css'

const bowlby = Bowlby_One_SC({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-display',
});

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-ledger-display',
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
      <body className={`${bowlby.variable} ${interTight.variable} ${jetbrainsMono.variable} ${fraunces.variable} ${interTight.className}`}>
        <ShaderBackground />
        <ReticleCursor />
        <RouteTransition>{children}</RouteTransition>
      </body>
    </html>
  )
}
