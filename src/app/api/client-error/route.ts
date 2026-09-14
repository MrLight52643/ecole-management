import { NextRequest, NextResponse } from 'next/server';

// Remontee des erreurs affichees par les error boundaries cote client :
// elles n'apparaissent dans aucun log serveur sans cet envoi explicite.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return new NextResponse(null, { status: 204 });

  const trim = (value: unknown, max: number) => String(value ?? '-').slice(0, max);

  console.error(
    `[CLIENT-ERROR] boundary=${trim(body.boundary, 20)} url=${trim(body.url, 200)}` +
      ` digest=${trim(body.digest, 40)} message=${trim(body.message, 300)}` +
      ` ua=${trim(request.headers.get('user-agent'), 200)}` +
      ` stack=${trim(body.stack, 2500).replace(/\s+/g, ' ')}`
  );

  return new NextResponse(null, { status: 204 });
}
