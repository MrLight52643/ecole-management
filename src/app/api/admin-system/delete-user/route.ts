import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { logger } from '@/lib/utils/logger';

// Service role client pour admin operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Vérifier que l'utilisateur est admin
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ success: false, error: 'Non authentifié' }, { status: 401 })
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle()

    const currentAccount = accountData as { role: string } | null;

    if (currentAccount?.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      )
    }

    // Récupérer les données du body
    const body = await request.json()
    const { userId } = body

    // Empêcher la suppression de son propre compte
    if (userId === user.id) {
      return NextResponse.json(
        { success: false, error: 'Impossible de supprimer votre propre compte' },
        { status: 400 }
      )
    }

    // ========================================
    // SUPPRESSION COMPLÈTE DU COMPTE
    // ========================================

    logger.log('[delete-user] Début suppression complète pour user_id:', userId)

    // 1. Récupérer les infos du compte (professeur_id et account_id)
    const { data: accountToDelete } = await supabase
      .from('professeur_accounts')
      .select('id, professeur_id')
      .eq('user_id', userId)
      .maybeSingle()

    // 2. Supprimer les affectations professeur-classe (si professeur_id existe)
    if (accountToDelete?.professeur_id) {
      const { error: affectationsError } = await supabase
        .from('affectations_profs_classes')
        .delete()
        .eq('professeur_id', accountToDelete.professeur_id)

      if (affectationsError) {
        logger.warn('[delete-user] Erreur suppression affectations:', affectationsError)
      }

      // 3. Supprimer le profil professeur
      const { error: professeurError } = await supabase
        .from('professeurs')
        .delete()
        .eq('id', accountToDelete.professeur_id)

      if (professeurError) {
        logger.warn('[delete-user] Erreur suppression professeur:', professeurError)
      }
    }

    // 4. Supprimer les liens parent-élève (si account_id existe)
    if (accountToDelete?.id) {
      const { error: parentElevesError } = await supabase
        .from('parent_eleves')
        .delete()
        .eq('parent_account_id', accountToDelete.id)

      if (parentElevesError) {
        logger.warn('[delete-user] Erreur suppression liens parent-élève:', parentElevesError)
      }
    }

    // 4. Supprimer le compte professeur_accounts
    const { error: professeurAccountError } = await supabase
      .from('professeur_accounts')
      .delete()
      .eq('user_id', userId)

    if (professeurAccountError) {
      logger.error('[delete-user] Erreur suppression professeur_account:', professeurAccountError)
      return NextResponse.json({ success: false, error: professeurAccountError.message }, { status: 400 })
    }

    // 6. Supprimer l'utilisateur auth avec le service role
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (authError) {
      logger.error('[delete-user] Erreur suppression auth:', authError)
      return NextResponse.json({ success: false, error: authError.message }, { status: 400 })
    }

    logger.log('[delete-user] ✅ Suppression complète réussie pour user_id:', userId)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    logger.error('[delete-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
