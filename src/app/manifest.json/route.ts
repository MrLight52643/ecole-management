import { NextResponse } from 'next/server';

const manifest = {
  name: 'Mosquée Omar',
  short_name: 'Mosquée Omar',
  description: 'Application de la Mosquée Omar',
  start_url: '/',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#3b82f6',
  orientation: 'portrait',
  icons: [
    { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  screenshots: [],
  categories: ['education', 'productivity'],
  shortcuts: [
    {
      name: 'Inscription',
      short_name: 'Inscrire',
      description: "Formulaire d'inscription",
      url: '/inscription',
      icons: [{ src: '/icon-192x192.png', sizes: '192x192' }],
    },
  ],
};

export async function GET() {
  return new NextResponse(JSON.stringify(manifest), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
}
