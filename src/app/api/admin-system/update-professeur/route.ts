import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { professeurId, accountId, userId, nom, prenom, telephone } = body;

    logger.log('[update-professeur] Body reçu:', { professeurId, accountId, userId, nom, prenom, telephone });

    if (!nom || !prenom) {
      logger.error('[update-professeur] Erreur: nom ou prenom manquant');
      return NextResponse.json(
        { success: false, error: 'nom et prenom requis' },
        { status: 400 }
      );
    }

    if (!professeurId && !accountId) {
      logger.error('[update-professeur] Erreur: professeurId et accountId manquants');
      return NextResponse.json(
        { success: false, error: 'professeurId ou accountId requis' },
        { status: 400 }
      );
    }

    // Vérifier que l'utilisateur actuel est admin
    const supabase = await createClient();
    const { data: currentUser } = await supabase.auth.getUser();

    if (!currentUser.user) {
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role')
      .eq('user_id', currentUser.user.id)
      .maybeSingle();

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null;

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    if (!isAdminSystem) {
      logger.error('[update-professeur] Accès refusé:', account);
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      );
    }

    logger.log('[update-professeur] Auth OK, professeurId:', professeurId);

    let data, error;

    if (professeurId) {
      // Mettre à jour le professeur existant
      const result = await (supabase
        .from('professeurs') as any)
        .update({
          nom,
          prenom,
          telephone: telephone || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', professeurId)
        .select()
        .maybeSingle();

      data = result.data;
      error = result.error;
    } else {
      logger.log('[update-professeur] Création nouveau professeur pour userId:', userId);

      // Créer un nouveau professeur
      // Récupérer l'email depuis auth avec service role
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      let email = null;

      if (serviceRoleKey && userId) {
        try {
          const { createClient: createAdminClient } = await import('@supabase/supabase-js');
          const adminClient = createAdminClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            serviceRoleKey,
            {
              auth: {
                autoRefreshToken: false,
                persistSession: false,
              },
            }
          );

          const { data: userData } = await adminClient.auth.admin.getUserById(userId);
          email = userData?.user?.email || null;
          logger.log('[update-professeur] Email récupéré depuis auth:', email);
        } catch (authError) {
          logger.error('[update-professeur] Erreur récupération email auth:', authError);
        }
      }

      const emailToUse = email || `${prenom.toLowerCase()}.${nom.toLowerCase()}@temp.local`;
      logger.log('[update-professeur] Email à utiliser:', emailToUse);

      // Utiliser service role pour bypasser RLS
      if (!serviceRoleKey) {
        return NextResponse.json(
          { success: false, error: 'SERVICE_ROLE_KEY manquante' },
          { status: 500 }
        );
      }

      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        serviceRoleKey,
        {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        }
      );

      const insertResult = await (adminClient
        .from('professeurs') as any)
        .insert({
          nom,
          prenom,
          email: emailToUse,
          telephone: telephone || null,
        })
        .select()
        .maybeSingle();

      data = insertResult.data;
      error = insertResult.error;

      logger.log('[update-professeur] Résultat insertion:', { data, error });

      // Mettre à jour le compte pour lier le professeur
      if (!error && data && accountId) {
        logger.log('[update-professeur] Mise à jour professeur_id dans account:', accountId);
        const updateResult = await (adminClient
          .from('professeur_accounts') as any)
          .update({
            professeur_id: data.id,
            updated_at: new Date().toISOString(),
          })
          .eq('id', accountId);

        logger.log('[update-professeur] Résultat update account:', updateResult);
      }
    }

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    logger.error('[update-professeur] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
