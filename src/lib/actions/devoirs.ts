'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import type { DevoirFormData, MarquerDevoirVuData } from '@/lib/validations/devoir';
import { devoirSchema, marquerDevoirVuSchema } from '@/lib/validations/devoir';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

type ActionResult = {
  success: boolean;
  error?: string;
  data?: any;
};

/**
 * Récupère le compte professeur/admin de l'utilisateur connecté
 */
async function getCurrentUserAccount() {
  const supabase = await createClient();

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return { error: 'Non authentifié' };
  }

  const { data: account, error: accountError } = await supabase
    .from('professeur_accounts')
    .select('id, organisation_id, role, active_role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (accountError || !account) {
    return { error: 'Compte introuvable' };
  }

  return { user, account };
}

/**
 * Créer un nouveau devoir
 */
export async function createDevoir(data: DevoirFormData): Promise<ActionResult> {
  try {
    // Validation
    const validated = devoirSchema.parse(data);

    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    // Vérifier que l'utilisateur est admin ou prof
    const userRole = account!.active_role || account!.role;
    if (!['admin', 'professeur'].includes(userRole)) {
      return { success: false, error: 'Accès non autorisé' };
    }

    const supabase = await createClient();

    // Préparer les données
    const devoirData: any = {
      titre: validated.titre,
      description: validated.description || null,
      note: validated.note || null,
      deadline: validated.deadline || null,
      created_by: user!.id,
      organisation_id: account!.organisation_id,
    };

    // Assignation
    if (validated.assignation_type === 'eleve') {
      devoirData.eleve_id = validated.eleve_id;
      devoirData.classe_id = null;
    } else {
      devoirData.classe_id = validated.classe_id;
      devoirData.eleve_id = null;
    }

    // Insérer
    const { data: devoir, error } = await supabase
      .from('devoirs')
      .insert(devoirData)
      .select()
      .maybeSingle();

    if (error) {
      logger.error('Erreur création devoir:', error);
      return { success: false, error: 'Erreur lors de la création du devoir' };
    }

    // Envoyer notification push aux parents de tous les élèves de la classe
    if (data.classe_id) {
      logger.log('📤 [createDevoir] Préparation notifications pour classe:', data.classe_id);

      try {
        // Récupérer tous les élèves de la classe
        const { data: eleves } = await supabase
          .from('eleves')
          .select('id, nom, prenom')
          .eq('classe_id', data.classe_id)
          .eq('actif', true);

        if (eleves && eleves.length > 0) {
          logger.log(`📤 [createDevoir] ${eleves.length} élève(s) dans la classe`);

          // Envoyer une notification à chaque parent
          for (const eleve of eleves) {
            const eleveNom = `${eleve.prenom} ${eleve.nom}`;
            const subscriptions = await getParentSubscriptionsForEleve(eleve.id);

            if (subscriptions.length > 0) {
              const notifBody = `Nouveau devoir : ${data.titre}`;

              await sendPushToSubscriptions(subscriptions, {
                title: eleveNom,
                body: notifBody,
                icon: '/icon-192x192.png',
                data: {
                  type: 'deduction', // Pas de type "devoir" pour l'instant
                  eleveId: eleve.id,
                  url: `/parent/devoirs`,
                },
              }).catch((error) => {
                logger.error(`❌ [createDevoir] Erreur envoi notification pour ${eleveNom}:`, error);
              });
            }
          }

          logger.log('✅ [createDevoir] Notifications envoyées');
        }
      } catch (error) {
        logger.error('❌ [createDevoir] Erreur envoi notifications:', error);
        // Ne pas bloquer la création du devoir si les notifications échouent
      }
    }

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true, data: devoir };
  } catch (error: any) {
    logger.error('Erreur createDevoir:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Mettre à jour un devoir existant
 */
export async function updateDevoir(
  devoirId: string,
  data: Partial<DevoirFormData>
): Promise<ActionResult> {
  try {
    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = await createClient();

    // Vérifier que le devoir existe et appartient à l'utilisateur (ou admin)
    const { data: existingDevoir, error: fetchError } = await supabase
      .from('devoirs')
      .select('*')
      .eq('id', devoirId)
      .maybeSingle();

    if (fetchError || !existingDevoir) {
      return { success: false, error: 'Devoir introuvable' };
    }

    const userRole = account!.active_role || account!.role;
    const isAdmin = userRole === 'admin';
    const isOwner = existingDevoir.created_by === user!.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Préparer les données de mise à jour
    const updateData: any = {};

    if (data.titre !== undefined) updateData.titre = data.titre;
    if (data.description !== undefined) updateData.description = data.description || null;
    if (data.note !== undefined) updateData.note = data.note || null;
    if (data.deadline !== undefined) updateData.deadline = data.deadline || null;

    // Assignation
    if (data.assignation_type) {
      if (data.assignation_type === 'eleve') {
        updateData.eleve_id = data.eleve_id;
        updateData.classe_id = null;
      } else {
        updateData.classe_id = data.classe_id;
        updateData.eleve_id = null;
      }
    }

    // Mettre à jour
    const { error } = await supabase
      .from('devoirs')
      .update(updateData)
      .eq('id', devoirId);

    if (error) {
      logger.error('Erreur update devoir:', error);
      return { success: false, error: 'Erreur lors de la mise à jour' };
    }

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: any) {
    logger.error('Erreur updateDevoir:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Supprimer un devoir
 */
export async function deleteDevoir(devoirId: string): Promise<ActionResult> {
  try {
    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = await createClient();

    // Vérifier que le devoir existe
    const { data: existingDevoir, error: fetchError } = await supabase
      .from('devoirs')
      .select('*')
      .eq('id', devoirId)
      .maybeSingle();

    if (fetchError || !existingDevoir) {
      return { success: false, error: 'Devoir introuvable' };
    }

    const userRole = account!.active_role || account!.role;
    const isAdmin = userRole === 'admin';
    const isOwner = existingDevoir.created_by === user!.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Supprimer
    const { error } = await supabase
      .from('devoirs')
      .delete()
      .eq('id', devoirId);

    if (error) {
      logger.error('Erreur delete devoir:', error);
      return { success: false, error: 'Erreur lors de la suppression' };
    }

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: any) {
    logger.error('Erreur deleteDevoir:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Récupérer tous les devoirs (admin: tous, prof: seulement les siens)
 */
export async function getDevoirs(): Promise<ActionResult> {
  try {
    const { account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const supabase = await createClient();

    // Récupérer avec relations (élève, classe)
    const { data: devoirs, error } = await supabase
      .from('devoirs')
      .select(`
        *,
        eleve:eleves(id, nom, prenom),
        classe:classes(id, nom)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      logger.error('Erreur fetch devoirs:', error);
      return { success: false, error: 'Erreur lors de la récupération' };
    }

    return { success: true, data: devoirs };
  } catch (error: any) {
    logger.error('Erreur getDevoirs:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Récupérer les devoirs pour un parent (devoirs de ses enfants)
 */
export async function getDevoirsForParent(): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer les devoirs avec relations et statut "vu"
    const { data: devoirs, error } = await supabase
      .from('devoirs')
      .select(`
        *,
        eleve:eleves(id, nom, prenom, classe_id, classe:classes(id, nom)),
        classe:classes(id, nom),
        devoirs_vus(id, vu_at, eleve_id)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      logger.error('Erreur fetch devoirs parent:', error);
      return { success: false, error: 'Erreur lors de la récupération' };
    }

    return { success: true, data: devoirs };
  } catch (error: any) {
    logger.error('Erreur getDevoirsForParent:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Marquer un devoir comme vu par un parent pour un élève
 */
export async function marquerDevoirVu(data: MarquerDevoirVuData): Promise<ActionResult> {
  try {
    // Validation
    const validated = marquerDevoirVuSchema.parse(data);

    const supabase = await createClient();

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer le compte parent
    const { data: parentAccount, error: parentAccountError } = await supabase
      .from('professeur_accounts')
      .select('id')
      .eq('user_id', user.id)
      .eq('role', 'parent')
      .maybeSingle();

    if (parentAccountError || !parentAccount) {
      return { success: false, error: 'Compte parent introuvable' };
    }

    // Vérifier que le parent est bien lié à cet élève
    const { data: parentEleve, error: checkError } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('eleve_id', validated.eleve_id)
      .eq('parent_account_id', parentAccount.id)
      .maybeSingle();

    if (checkError || !parentEleve) {
      return { success: false, error: 'Vous n\'êtes pas autorisé à voir ce devoir' };
    }

    // Insérer ou ignorer si déjà vu
    const { error } = await supabase
      .from('devoirs_vus')
      .upsert({
        devoir_id: validated.devoir_id,
        eleve_id: validated.eleve_id,
        parent_user_id: user.id,
      }, {
        onConflict: 'devoir_id,eleve_id,parent_user_id',
      });

    if (error) {
      logger.error('Erreur marquer devoir vu:', error);
      return { success: false, error: 'Erreur lors du marquage' };
    }

    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: any) {
    logger.error('Erreur marquerDevoirVu:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}

/**
 * Récupérer les statuts "vu" pour un devoir (admin/prof)
 */
export async function getDevoirStatutsVus(devoirId: string): Promise<ActionResult> {
  try {
    const { account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const userRole = account!.active_role || account!.role;
    if (!['admin', 'professeur'].includes(userRole)) {
      return { success: false, error: 'Accès non autorisé' };
    }

    const supabase = await createClient();

    // Récupérer le devoir avec ses vus
    const { data: devoir, error: devoirError } = await supabase
      .from('devoirs')
      .select(`
        *,
        devoirs_vus(
          id,
          vu_at,
          eleve_id,
          parent_user_id
        ),
        eleve:eleves(id, nom, prenom),
        classe:classes(id, nom)
      `)
      .eq('id', devoirId)
      .maybeSingle();

    if (devoirError) {
      logger.error('Erreur fetch devoir statuts:', devoirError);
      return { success: false, error: 'Erreur lors de la récupération' };
    }

    if (!devoir) {
      return { success: false, error: 'Devoir non trouvé' };
    }

    // Si devoir de classe, récupérer tous les élèves
    let eleves: any[] = [];
    if (devoir.classe_id) {
      const { data: elevesData, error: elevesError } = await supabase
        .from('eleves')
        .select('id, nom, prenom')
        .eq('classe_id', devoir.classe_id)
        .eq('actif', true);

      if (!elevesError) {
        eleves = elevesData || [];
      }
    } else if (devoir.eleve_id) {
      eleves = [devoir.eleve];
    }

    return { success: true, data: { devoir, eleves } };
  } catch (error: any) {
    logger.error('Erreur getDevoirStatutsVus:', error);
    return { success: false, error: error.message || 'Erreur inconnue' };
  }
}
