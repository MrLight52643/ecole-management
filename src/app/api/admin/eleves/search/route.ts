import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { CACHE_SHORT } from '@/lib/utils/cache-headers';
import { logger } from '@/lib/utils/logger';

export async function GET(request: NextRequest) {
  try {
    // Vérifier que l'utilisateur est admin
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const searchQuery = searchParams.get('q');

    if (!searchQuery || searchQuery.length < 2) {
      return NextResponse.json([], { headers: CACHE_SHORT });
    }

    // Rechercher les élèves par nom ou prénom
    const eleves = await query<{
      id: string;
      nom: string;
      prenom: string;
      formule_inscription: string;
      classe_id: string | null;
      classe: { nom: string; niveau: string } | null;
    }>(
      `SELECT e.id, e.nom, e.prenom, e.formule_inscription, e.classe_id,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('nom', c.nom, 'niveau', c.niveau)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.actif = true
         AND (e.nom ILIKE $1 OR e.prenom ILIKE $1)
       ORDER BY e.nom
       LIMIT 10`,
      [`%${searchQuery}%`]
    );

    return NextResponse.json(eleves || [], { headers: CACHE_SHORT });
  } catch (error) {
    logger.error('Erreur API search:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
