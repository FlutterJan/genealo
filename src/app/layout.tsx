import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-sans',
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-serif',
});

export const metadata: Metadata = {
  title: 'genealo — Przestrzenna Kronika Rodzinna',
  description:
    'Luksusowa, interaktywna kronika genealogiczna 3D dla całej rodziny: wspomnienia, zdjęcia, kontakty i stopnie pokrewieństwa z kontrolą prywatności.',
  applicationName: 'genealo',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'genealo',
  },
};

export const viewport: Viewport = {
  themeColor: '#F4EFE6',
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
    <html
      lang="pl"
      className={`${plusJakartaSans.variable} ${cormorantGaramond.variable}`}
    >
      <body className="font-sans antialiased selection:bg-[#C9A462]/25 selection:text-[#211B18]">
        {children}
      </body>
    </html>
  );
}
