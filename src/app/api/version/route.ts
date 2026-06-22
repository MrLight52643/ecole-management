import { NextResponse } from 'next/server';

// Timestamp figé au démarrage du serveur — change à chaque redéploiement
const BUILD_TIME = Date.now().toString();

export function GET() {
  return NextResponse.json(
    { v: BUILD_TIME },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}
