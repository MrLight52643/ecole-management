import { NextRequest, NextResponse } from 'next/server';
import { demarrerSession } from '@/lib/actions/sessions-cours';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { classeId, heureArrivee } = body;

    if (!classeId || !heureArrivee) {
      return NextResponse.json(
        { error: 'classeId et heureArrivee requis' },
        { status: 400 }
      );
    }

    const result = await demarrerSession(classeId, heureArrivee);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error) {
    return NextResponse.json(
      { error: 'Erreur lors du démarrage de la session' },
      { status: 500 }
    );
  }
}
