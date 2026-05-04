import type { Metadata } from 'next'
import { Bowlby_One_SC, Inter_Tight, JetBrains_Mono } from 'next/font/google'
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
      <body className={`${bowlby.variable} ${interTight.variable} ${jetbrainsMono.variable} ${interTight.className}`}>
        {children}
      </body>
    </html>
  )
}
