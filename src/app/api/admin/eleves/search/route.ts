import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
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
    const query = searchParams.get('q');

    if (!query || query.length < 2) {
      return NextResponse.json([], { headers: CACHE_SHORT });
    }

    const supabase = await createClient();

    // Rechercher les élèves par nom ou prénom
    const { data: eleves, error } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom,
        formule_inscription,
        classe_id,
        classe:classes!eleves_classe_id_fkey (nom, niveau)
      `)
      .eq('actif', true)
      .or(`nom.ilike.%${query}%,prenom.ilike.%${query}%`)
      .limit(10);

    if (error) {
      logger.error('Erreur recherche élèves:', error);
      return NextResponse.json({ error: 'Erreur lors de la recherche' }, { status: 500 });
    }

    return NextResponse.json(eleves || [], { headers: CACHE_SHORT });
  } catch (error) {
    logger.error('Erreur API search:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
