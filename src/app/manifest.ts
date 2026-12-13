import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'genealo — Przestrzenna Kronika Rodzinna',
    short_name: 'genealo',
    description:
      'Interaktywne drzewo genealogiczne 3D ze wspomnieniami, zdjęciami i kontrolą prywatności.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F3E6',
    theme_color: '#F7F3E6',
    lang: 'pl',
    icons: [
      {
        src: '/icon',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
