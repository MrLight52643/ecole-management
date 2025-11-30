import { NextRequest, NextResponse } from 'next/server';
import { terminerSession } from '@/lib/actions/sessions-cours';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, heureDepart } = body;

    if (!sessionId || !heureDepart) {
      return NextResponse.json(
        { error: 'sessionId et heureDepart requis' },
        { status: 400 }
      );
    }

    const result = await terminerSession(sessionId, heureDepart);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error) {
    return NextResponse.json(
      { error: 'Erreur lors de la fin de la session' },
      { status: 500 }
    );
  }
}
