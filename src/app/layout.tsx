import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'genealo — Przestrzenna Kronika Rodzinna',
  description:
    'Interaktywne drzewo genealogiczne 3D dla całej rodziny: wspomnienia, zdjęcia, kontakty i stopnie pokrewieństwa z kontrolą prywatności.',
  applicationName: 'genealo',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'genealo',
  },
};

export const viewport: Viewport = {
  themeColor: '#F7F3E6',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" className={inter.variable}>
      <body className="font-sans antialiased selection:bg-[#1F1E1B]/15 selection:text-[#1F1E1B]">
        {children}
      </body>
    </html>
  );
}
