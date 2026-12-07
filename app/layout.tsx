import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { siteOrigin } from '@/lib/site';
import './globals.css';

const geist = Geist({ subsets: ['latin'], weight: ['400', '700', '900'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], weight: ['400'], variable: '--font-geist-mono', display: 'swap' });

export const metadata: Metadata = {
  // `og:image` requires an absolute base; `siteOrigin` resolves one per deploy.
  metadataBase: new URL(siteOrigin()),
  title: 'DEVWRAP — Developer year in review',
  description: 'A precise, personal year in code.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className={`${geist.variable} ${geistMono.variable}`}>{children}</body></html>;
}
