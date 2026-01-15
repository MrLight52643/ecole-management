'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export type SessionCours = {
  id: string;
  professeur_id: string;
  classe_id: string;
  date: string;
  heure_arrivee: string;
  heure_depart: string | null;
  heure_prevue_debut: string;
  heure_prevue_fin: string;
  retard_minutes: number | null;
  depart_anticipe_minutes: number | null;
  duree_effective_minutes: number | null;
  duree_prevue_minutes: number | null;
  notes: string | null;
  statut: 'en_cours' | 'termine' | 'annule';
  created_at: string;
  updated_at: string;
};

export type StatsSessionsProfesseur = {
  total_sessions: number;
  sessions_terminees: number;
  total_retard_minutes: number;
  total_depart_anticipe_minutes: number;
  moyenne_retard_minutes: number;
  moyenne_depart_anticipe_minutes: number;
  taux_ponctualite_arrivee: number;
  taux_ponctualite_depart: number;
  duree_moyenne_effective: number;
  duree_moyenne_prevue: number;
  taux_respect_duree: number;
};

/**
 * Démarrer une session de cours (enregistrer l'heure d'arrivée)
 */
export async function demarrerSession(
  classeId: string,
  heureArrivee: string // Format: "HH:MM"
): Promise<ActionResult<SessionCours>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    // Récupérer les horaires de la classe
    const { data: classe, error: classeError } = await supabase
      .from('classes')
      .select('horaire_debut, horaire_fin')
      .eq('id', classeId)
      .maybeSingle();

    const classeData = classe as any;
    if (classeError || !classeData) {
      return { success: false, error: 'Classe non trouvée' };
    }

    if (!classeData.horaire_debut || !classeData.horaire_fin) {
      return { success: false, error: 'Horaires de la classe non définis' };
    }

    const today = new Date().toISOString().split('T')[0];

    // Vérifier si une session existe déjà aujourd'hui
    const { data: existingSession } = await supabase
      .from('sessions_cours')
      .select('*')
      .eq('professeur_id', account.professeur_id)
      .eq('classe_id', classeId)
      .eq('date', today)
      .neq('statut', 'annule')
      .maybeSingle();

    if (existingSession) {
      return { success: false, error: 'Une session est déjà en cours pour cette classe aujourd\'hui' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la session
    const { data: session, error: insertError} = await (supabase
      .from('sessions_cours') as any)
      .insert({
        professeur_id: account.professeur_id,
        classe_id: classeId,
        date: today,
        heure_arrivee: heureArrivee,
        heure_prevue_debut: classeData.horaire_debut,
        heure_prevue_fin: classeData.horaire_fin,
        statut: 'en_cours',
        organisation_id: organisationId || undefined,
      })
      .select()
      .maybeSingle();

    if (insertError) {
      return { success: false, error: insertError.message };
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: session as SessionCours,
      message: `Session démarrée à ${heureArrivee}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du démarrage de la session',
    };
  }
}

/**
 * Terminer une session de cours (enregistrer l'heure de départ)
 */
export async function terminerSession(
  sessionId: string,
  heureDepart: string // Format: "HH:MM"
): Promise<ActionResult<SessionCours>> {
  try {
    const supabase = await createClient();

    const { data: session, error: updateError } = await (supabase
      .from('sessions_cours') as any)
      .update({
        heure_depart: heureDepart,
        statut: 'termine',
      })
      .eq('id', sessionId)
      .select()
      .maybeSingle();

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: session as SessionCours,
      message: `Session terminée à ${heureDepart}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la fin de la session',
    };
  }
}

/**
 * Récupérer la session en cours pour une classe
 */
export async function getSessionEnCours(classeId: string): Promise<ActionResult<SessionCours | null>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date().toISOString().split('T')[0];

    const { data: session, error } = await supabase
      .from('sessions_cours')
      .select('*')
      .eq('professeur_id', account.professeur_id)
      .eq('classe_id', classeId)
      .eq('date', today)
      .eq('statut', 'en_cours')
      .maybeSingle();

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: session as SessionCours | null,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de la session',
    };
  }
}

/**
 * Récupérer les sessions d'un professeur avec filtres
 */
export async function getSessionsProfesseur(
  professeurId?: string,
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<SessionCours[]>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    // Si pas de professeurId fourni, utiliser celui du compte connecté
    const targetProfesseurId = professeurId || account?.professeur_id;

    if (!targetProfesseurId) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    let query = supabase
      .from('sessions_cours')
      .select(`
        *,
        classe:classes(id, nom, niveau),
        professeur:professeurs(id, nom, prenom)
      `)
      .eq('professeur_id', targetProfesseurId)
      .neq('statut', 'annule')
      .order('date', { ascending: false })
      .order('heure_arrivee', { ascending: false });

    if (dateDebut) {
      query = query.gte('date', dateDebut);
    }
    if (dateFin) {
      query = query.lte('date', dateFin);
    }

    const { data: sessions, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: sessions as any,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des sessions',
    };
  }
}

/**
 * Récupérer toutes les sessions (Admin uniquement)
 */
export async function getToutesSessions(
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<SessionCours[]>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from('sessions_cours')
      .select(`
        *,
        classe:classes(id, nom, niveau),
        professeur:professeurs(id, nom, prenom)
      `)
      .neq('statut', 'annule')
      .order('date', { ascending: false })
      .order('heure_arrivee', { ascending: false });

    if (dateDebut) {
      query = query.gte('date', dateDebut);
    }
    if (dateFin) {
      query = query.lte('date', dateFin);
    }

    const { data: sessions, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: sessions as any,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des sessions',
    };
  }
}

/**
 * Récupérer les statistiques d'un professeur
 */
export async function getStatsProfesseur(
  professeurId?: string,
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<StatsSessionsProfesseur>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    const targetProfesseurId = professeurId || account?.professeur_id;

    if (!targetProfesseurId) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const { data, error } = await (supabase as any).rpc('get_stats_sessions_professeur', {
      p_professeur_id: targetProfesseurId,
      p_date_debut: dateDebut || undefined,
      p_date_fin: dateFin || undefined,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data || data.length === 0) {
      return {
        success: true,
        data: {
          total_sessions: 0,
          sessions_terminees: 0,
          total_retard_minutes: 0,
          total_depart_anticipe_minutes: 0,
          moyenne_retard_minutes: 0,
          moyenne_depart_anticipe_minutes: 0,
          taux_ponctualite_arrivee: 0,
          taux_ponctualite_depart: 0,
          duree_moyenne_effective: 0,
          duree_moyenne_prevue: 0,
          taux_respect_duree: 0,
        },
      };
    }

    return {
      success: true,
      data: data[0] as StatsSessionsProfesseur,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

/**
 * Modifier une session (Admin uniquement ou professeur pour session du jour)
 */
export async function modifierSession(
  sessionId: string,
  data: {
    heure_arrivee?: string;
    heure_depart?: string;
    notes?: string;
    statut?: 'en_cours' | 'termine' | 'annule';
  }
): Promise<ActionResult<SessionCours>> {
  try {
    const supabase = await createClient();

    const { data: session, error: updateError } = await (supabase
      .from('sessions_cours') as any)
      .update(data)
      .eq('id', sessionId)
      .select()
      .maybeSingle();

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    revalidatePath('/prof');
    revalidatePath('/admin');

    return {
      success: true,
      data: session as SessionCours,
      message: 'Session modifiée avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification de la session',
    };
  }
}

/**
 * Fermer automatiquement les sessions qui ont dépassé l'heure de fin prévue
 * (Appelée périodiquement ou au chargement du dashboard)
 */
export async function fermerSessionsAutomatiquement(): Promise<ActionResult<number>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    // Récupérer toutes les sessions en cours du professeur aujourd'hui
    const { data: sessionsEnCours, error: fetchError } = await supabase
      .from('sessions_cours')
      .select('*')
      .eq('professeur_id', account.professeur_id)
      .eq('date', today)
      .eq('statut', 'en_cours');

    if (fetchError) {
      return { success: false, error: fetchError.message };
    }

    if (!sessionsEnCours || sessionsEnCours.length === 0) {
      return { success: true, data: 0, message: 'Aucune session à fermer' };
    }

    let sessionsFermees = 0;

    // Pour chaque session en cours, vérifier si l'heure de fin est dépassée
    for (const session of sessionsEnCours) {
      const sess = session as any;
      const heureFin = sess.heure_prevue_fin;

      // Comparer les heures (format HH:MM)
      if (currentTime >= heureFin) {
        // Fermer la session automatiquement à l'heure de fin prévue
        await (supabase
          .from('sessions_cours') as any)
          .update({
            heure_depart: heureFin,
            statut: 'termine',
            notes: sess.notes
              ? `${sess.notes}\n\n⚠️ Session fermée automatiquement à l'heure de fin prévue.`
              : '⚠️ Session fermée automatiquement à l\'heure de fin prévue.',
          })
          .eq('id', sess.id);

        sessionsFermees++;
      }
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: sessionsFermees,
      message: sessionsFermees > 0
        ? `${sessionsFermees} session(s) fermée(s) automatiquement`
        : 'Aucune session à fermer',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la fermeture automatique',
    };
  }
}

/**
 * Récupérer les cours du jour pour le professeur avec leurs sessions
 */
export async function getCoursAujourdhui(): Promise<ActionResult<any[]>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date();
    const joursSemaine = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const jourAujourdhui = joursSemaine[today.getDay()];
    const todayStr = today.toISOString().split('T')[0];

    // Récupérer les classes du professeur qui ont cours aujourd'hui
    const { data: classes, error: classesError } = await supabase
      .from('classes')
      .select('id, nom, horaire_debut, horaire_fin, jours_semaine')
      .eq('professeur_id', account.professeur_id)
      .eq('actif', true)
      .contains('jours_semaine', [jourAujourdhui]);

    if (classesError) {
      return { success: false, error: classesError.message };
    }

    if (!classes || classes.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque classe, récupérer la session du jour (en cours ou terminée)
    const coursAvecSessions = await Promise.all(
      classes.map(async (classe: any) => {
        const { data: sessions } = await supabase
          .from('sessions_cours')
          .select('*')
          .eq('professeur_id', account.professeur_id)
          .eq('classe_id', classe.id)
          .eq('date', todayStr)
          .neq('statut', 'annule')
          .maybeSingle();

        const sessionData = sessions as any;
        const sessionEnCours = sessionData?.statut === 'en_cours' ? sessionData : null;
        const sessionTerminee = sessionData?.statut === 'termine' ? sessionData : null;

        return {
          classe,
          sessionEnCours,
          sessionTerminee,
        };
      })
    );

    return {
      success: true,
      data: coursAvecSessions,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des cours',
    };
  }
}

/**
 * Enregistrer l'heure d'arrivée du professeur (simplifié)
 * Alias pour demarrerSession avec paramètres explicites
 */
export async function enregistrerHeureArrivee(params: {
  classeId: string;
  heureArrivee: string;
  horairePrevuDebut: string;
  horairePrevuFin: string;
}): Promise<ActionResult<SessionCours>> {
  return demarrerSession(params.classeId, params.heureArrivee);
}
