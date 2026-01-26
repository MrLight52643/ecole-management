import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

/**
 * Liste les élèves récents avec déductions
 * GET /api/notifications/list-eleves
 */
export async function GET() {
  try {
    // Récupérer les 10 dernières déductions
    const deductions = await query<{
      eleve_id: string;
      motif: string;
      points_deduits: number;
      created_at: string;
    }>(
      'SELECT eleve_id, motif, points_deduits, created_at FROM deductions_points ORDER BY created_at DESC LIMIT 10'
    );

    // Récupérer les infos des élèves
    const eleveIds = [...new Set(deductions?.map((d) => d.eleve_id) || [])];

    let eleves: { id: string; nom: string; prenom: string }[] = [];
    if (eleveIds.length > 0) {
      eleves = await query<{ id: string; nom: string; prenom: string }>(
        'SELECT id, nom, prenom FROM eleves WHERE id = ANY($1)',
        [eleveIds]
      );
    }

    // Mapper
    const elevesMap = new Map(eleves?.map((e) => [e.id, e]) || []);

    const result = deductions?.map((d) => {
      const eleve = elevesMap.get(d.eleve_id);
      return {
        eleve_id: d.eleve_id,
        nom_complet: eleve ? `${eleve.prenom} ${eleve.nom}` : 'Inconnu',
        motif: d.motif,
        points_deduits: d.points_deduits,
        date: d.created_at,
      };
    }) || [];

    return NextResponse.json({
      success: true,
      message: 'Dernières déductions',
      deductions: result,
      help: 'Copie un eleve_id et va sur: /api/notifications/debug-eleve?eleve_id=XXX',
    });
  } catch (error) {
    logger.error('❌ [List Eleves] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
