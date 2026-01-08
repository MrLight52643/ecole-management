'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { startOfMonth, endOfMonth, subDays, format } from 'date-fns';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type DashboardStats = {
  totalEleves: number;
  totalClasses: number;
  totalProfesseurs: number;
  inscriptionsEnAttente: number;
  presencesAujourdhui: {
    presents: number;
    absents: number;
    retards: number;
    total: number;
    tauxPresence: number;
  };
};

export type PresenceParJour = {
  date: string;
  presents: number;
  absents: number;
  retards: number;
};

export type AbsencesParClasse = {
  classe: string;
  absences: number;
};

export type RepartitionFormules = {
  formule: string;
  count: number;
};

export type Alerte = {
  id: string;
  type: 'absence' | 'retard' | 'inscription';
  severite: 'haute' | 'moyenne' | 'basse';
  titre: string;
  description: string;
  eleveId?: string;
  eleveNom?: string;
  date?: string;
};

/**
 * Récupère les statistiques globales du dashboard
 */
export async function getDashboardStats(): Promise<ActionResult<DashboardStats>> {
  const startTime = Date.now();
  logger.log('📊 [DASHBOARD] getDashboardStats - START');

  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();
    logger.log(`⏱️  [DASHBOARD] createClient took ${Date.now() - startTime}ms`);

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const aujourdhui = new Date().toISOString().split('T')[0];

    // Total élèves actifs (filtrés par organisation)
    logger.log('🔍 [DASHBOARD] Querying eleves...');
    let queryStart = Date.now();
    const { count: totalEleves } = await supabase
      .from('eleves')
      .select('*', { count: 'exact', head: true })
      .eq('actif', true)
      .eq('organisation_id', organisationId);
    logger.log(`⏱️  [DASHBOARD] eleves query took ${Date.now() - queryStart}ms - Count: ${totalEleves}`);

    // Total classes actives (filtrées par organisation)
    logger.log('🔍 [DASHBOARD] Querying classes...');
    queryStart = Date.now();
    const { count: totalClasses } = await supabase
      .from('classes')
      .select('*', { count: 'exact', head: true })
      .eq('actif', true)
      .eq('organisation_id', organisationId);
    logger.log(`⏱️  [DASHBOARD] classes query took ${Date.now() - queryStart}ms - Count: ${totalClasses}`);

    // Total professeurs actifs (filtrés par organisation)
    logger.log('🔍 [DASHBOARD] Querying professeurs...');
    queryStart = Date.now();
    const { count: totalProfesseurs } = await supabase
      .from('professeurs')
      .select('*', { count: 'exact', head: true })
      .eq('actif', true)
      .eq('organisation_id', organisationId);
    logger.log(`⏱️  [DASHBOARD] professeurs query took ${Date.now() - queryStart}ms - Count: ${totalProfesseurs}`);

    // Inscriptions en attente (filtrées par organisation)
    logger.log('🔍 [DASHBOARD] Querying inscriptions...');
    queryStart = Date.now();
    const { count: inscriptionsEnAttente } = await supabase
      .from('inscriptions')
      .select('*', { count: 'exact', head: true })
      .eq('organisation_id', organisationId)
      .in('statut', ['en_attente', 'contacte', 'rdv_fixe']);
    logger.log(`⏱️  [DASHBOARD] inscriptions query took ${Date.now() - queryStart}ms - Count: ${inscriptionsEnAttente}`);

    // Présences aujourd'hui
    logger.log('🔍 [DASHBOARD] Querying presences...');
    queryStart = Date.now();
    const { data: presencesData } = await supabase
      .from('presences')
      .select('statut')
      .eq('date', aujourdhui);
    logger.log(`⏱️  [DASHBOARD] presences query took ${Date.now() - queryStart}ms - Rows: ${presencesData?.length || 0}`);

    const presents = presencesData?.filter((p: any) => p.statut === 'present').length || 0;
    const absents = presencesData?.filter((p: any) => p.statut === 'absent').length || 0;
    const retards = presencesData?.filter((p: any) => p.statut === 'retard').length || 0;
    // Le total des cours = present + retard + absent (TOUS les statuts)
    const total = presents + retards + absents;
    // Un retard = présent, donc on compte presents + retards
    const tauxPresence = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;

    return {
      success: true,
      data: {
        totalEleves: totalEleves || 0,
        totalClasses: totalClasses || 0,
        totalProfesseurs: totalProfesseurs || 0,
        inscriptionsEnAttente: inscriptionsEnAttente || 0,
        presencesAujourdhui: {
          presents,
          absents,
          retards,
          total,
          tauxPresence,
        },
      },
    };
  } catch (error) {
    logger.error('Erreur getDashboardStats:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les statistiques',
    };
  }
}

/**
 * Récupère l'évolution des présences sur les 30 derniers jours
 */
export async function getPresencesEvolution(): Promise<ActionResult<PresenceParJour[]>> {
  logger.log('📊 [getPresencesEvolution] START');
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const dateDebut = format(subDays(new Date(), 30), 'yyyy-MM-dd');
    const dateFin = format(new Date(), 'yyyy-MM-dd');

    logger.log('📅 [getPresencesEvolution] Date range:', { dateDebut, dateFin });

    // Filtrer les présences via JOIN avec élèves pour isoler par organisation
    const { data, error } = await supabase
      .from('presences')
      .select('date, statut, eleve:eleves!inner(organisation_id)')
      .gte('date', dateDebut)
      .lte('date', dateFin)
      .eq('eleve.organisation_id', organisationId)
      .order('date', { ascending: true });

    logger.log('📊 [getPresencesEvolution] Query result:', { rowCount: data?.length, error });

    if (error) {
      logger.error('❌ [getPresencesEvolution] Query error details:', error);
      throw error;
    }

    // Grouper par date
    const groupedByDate: Record<string, PresenceParJour> = {};

    data?.forEach((presence: any) => {
      if (!groupedByDate[presence.date]) {
        groupedByDate[presence.date] = {
          date: presence.date,
          presents: 0,
          absents: 0,
          retards: 0,
        };
      }

      if (presence.statut === 'present') groupedByDate[presence.date].presents++;
      else if (presence.statut === 'absent') groupedByDate[presence.date].absents++;
      else if (presence.statut === 'retard') groupedByDate[presence.date].retards++;
    });

    const result = Object.values(groupedByDate).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Erreur getPresencesEvolution:', error);
    // Retourner un tableau vide au lieu d'une erreur
    return {
      success: true,
      data: [],
    };
  }
}

/**
 * Récupère le nombre d'absences par classe du mois en cours
 */
export async function getAbsencesParClasse(): Promise<ActionResult<AbsencesParClasse[]>> {
  logger.log('📊 [getAbsencesParClasse] START');
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const dateDebut = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const dateFin = format(endOfMonth(new Date()), 'yyyy-MM-dd');

    logger.log('📅 [getAbsencesParClasse] Date range:', { dateDebut, dateFin });

    // Filtrer via JOIN avec élèves pour isoler par organisation
    const { data, error } = await supabase
      .from('presences')
      .select(`
        statut,
        classe:classes(nom),
        eleve:eleves!inner(organisation_id)
      `)
      .eq('statut', 'absent')
      .gte('date', dateDebut)
      .lte('date', dateFin)
      .eq('eleve.organisation_id', organisationId);

    logger.log('📊 [getAbsencesParClasse] Query result:', { rowCount: data?.length, error });

    if (error) {
      logger.error('❌ [getAbsencesParClasse] Query error details:', error);
      throw error;
    }

    // Grouper par classe
    const groupedByClasse: Record<string, number> = {};

    data?.forEach((presence: any) => {
      const classeNom = presence.classe?.nom || 'Non affecté';
      groupedByClasse[classeNom] = (groupedByClasse[classeNom] || 0) + 1;
    });

    const result = Object.entries(groupedByClasse)
      .map(([classe, absences]) => ({ classe, absences }))
      .sort((a, b) => b.absences - a.absences);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Erreur getAbsencesParClasse:', error);
    // Retourner un tableau vide au lieu d'une erreur
    return {
      success: true,
      data: [],
    };
  }
}

/**
 * Récupère la répartition des élèves par formule d'inscription
 */
export async function getRepartitionFormules(): Promise<ActionResult<RepartitionFormules[]>> {
  logger.log('📊 [getRepartitionFormules] START');
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const { data, error } = await supabase
      .from('eleves')
      .select('formule_inscription')
      .eq('actif', true)
      .eq('organisation_id', organisationId);

    logger.log('📊 [getRepartitionFormules] Query result:', { rowCount: data?.length, error });

    if (error) {
      logger.error('❌ [getRepartitionFormules] Query error details:', error);
      throw error;
    }

    // Grouper par formule
    const groupedByFormule: Record<string, number> = {};

    data?.forEach((eleve: any) => {
      const formule = eleve.formule_inscription;
      groupedByFormule[formule] = (groupedByFormule[formule] || 0) + 1;
    });

    const result = Object.entries(groupedByFormule)
      .map(([formule, count]) => ({ formule, count }))
      .sort((a, b) => b.count - a.count);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    logger.error('Erreur getRepartitionFormules:', error);
    // Retourner un tableau vide au lieu d'une erreur
    return {
      success: true,
      data: [],
    };
  }
}

/**
 * Récupère les alertes importantes (absences répétées, inscriptions en attente, etc.)
 */
export async function getAlertes(): Promise<ActionResult<Alerte[]>> {
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const alertes: Alerte[] = [];
    const dateDebut = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const dateFin = format(new Date(), 'yyyy-MM-dd');

    // 1. Absences répétées (> 3 absences ce mois) - filtré par organisation
    const { data: absencesData } = await supabase
      .from('presences')
      .select(`
        eleve_id,
        eleve:eleves!inner(nom, prenom, organisation_id)
      `)
      .eq('statut', 'absent')
      .eq('justifie', false)
      .gte('date', dateDebut)
      .lte('date', dateFin)
      .eq('eleve.organisation_id', organisationId);

    // Grouper par élève
    const absencesParEleve: Record<string, { count: number; nom: string; prenom: string }> = {};

    absencesData?.forEach((absence: any) => {
      const eleveId = absence.eleve_id;
      if (!absencesParEleve[eleveId]) {
        absencesParEleve[eleveId] = {
          count: 0,
          nom: absence.eleve?.nom || '',
          prenom: absence.eleve?.prenom || '',
        };
      }
      absencesParEleve[eleveId].count++;
    });

    // Créer alertes pour élèves avec > 3 absences
    Object.entries(absencesParEleve).forEach(([eleveId, data]) => {
      if (data.count >= 3) {
        alertes.push({
          id: `absence-${eleveId}`,
          type: 'absence',
          severite: data.count >= 5 ? 'haute' : 'moyenne',
          titre: 'Absences répétées',
          description: `${data.prenom} ${data.nom} : ${data.count} absence${data.count > 1 ? 's' : ''} non justifiée${data.count > 1 ? 's' : ''} ce mois`,
          eleveId,
          eleveNom: `${data.prenom} ${data.nom}`,
        });
      }
    });

    // 2. Inscriptions en attente (filtré par organisation)
    const { data: inscriptionsData, count: inscriptionsCount } = await supabase
      .from('inscriptions')
      .select('id, nom, prenom, created_at', { count: 'exact' })
      .eq('organisation_id', organisationId)
      .in('statut', ['en_attente', 'contacte']);

    if (inscriptionsCount && inscriptionsCount > 0) {
      alertes.push({
        id: 'inscriptions-en-attente',
        type: 'inscription',
        severite: inscriptionsCount >= 5 ? 'haute' : 'moyenne',
        titre: 'Inscriptions en attente',
        description: `${inscriptionsCount} inscription${inscriptionsCount > 1 ? 's' : ''} en attente de traitement`,
      });
    }

    // Trier par sévérité (haute > moyenne > basse)
    alertes.sort((a, b) => {
      const severiteOrder = { haute: 0, moyenne: 1, basse: 2 };
      return severiteOrder[a.severite] - severiteOrder[b.severite];
    });

    return {
      success: true,
      data: alertes,
    };
  } catch (error) {
    logger.error('Erreur getAlertes:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les alertes',
    };
  }
}
