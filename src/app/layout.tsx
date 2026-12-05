import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { ConvexClientProvider } from '@/components/ConvexClientProvider';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'LendLoop — Neighborhood Tool Library',
  description: 'Borrow what you need. Lend what you don’t.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
        <body className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
