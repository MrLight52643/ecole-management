import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

/**
 * Liste les élèves récents avec déductions
 * GET /api/notifications/list-eleves
 */
export async function GET() {
  try {
    const supabase = await createClient();

    // Récupérer les 10 dernières déductions
    const { data: deductions, error: dedError } = await supabase
      .from('deductions_points')
      .select('eleve_id, motif, points_deduits, created_at')
      .order('created_at', { ascending: false })
      .limit(10);

    if (dedError) {
      logger.error('Erreur déductions:', dedError);
    }

    // Récupérer les infos des élèves
    const eleveIds = [...new Set(deductions?.map((d: any) => d.eleve_id) || [])];

    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select('id, nom, prenom')
      .in('id', eleveIds);

    if (elevesError) {
      logger.error('Erreur élèves:', elevesError);
    }

    // Mapper
    const elevesMap = new Map(eleves?.map((e: any) => [e.id, e]) || []);

    const result = deductions?.map((d: any) => {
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
