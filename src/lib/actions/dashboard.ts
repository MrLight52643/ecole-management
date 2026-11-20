'use server';

import { query, queryOne } from '@/lib/db';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { startOfMonth, endOfMonth, subDays, format } from 'date-fns';
import { logger } from '@/lib/utils/logger';
import { nomJour } from '@/lib/helpers/horaires-classe';
import { dateLocale } from '@/lib/utils/dates';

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

export type DashboardFilters = {
  classeId?: string;
  periode?: 'semaine' | 'mois' | 'trimestre' | 'annee';
  dateDebut?: string;
  dateFin?: string;
};

export type ComparatifStats = {
  periode_actuelle: { presents: number; absents: number; retards: number; total: number; taux: number };
  periode_precedente: { presents: number; absents: number; retards: number; total: number; taux: number };
  evolution: { presents: number; absents: number; retards: number; taux: number };
};

/**
 * Récupère les statistiques globales du dashboard
 */
export async function getDashboardStats(): Promise<ActionResult<DashboardStats>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const aujourdhui = dateLocale();

    // Requêtes parallèles
    const [totalEleves, totalClasses, totalProfesseurs, inscriptionsEnAttente, presencesData] = await Promise.all([
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM eleves WHERE actif = true AND organisation_id = $1', [organisationId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM classes WHERE actif = true AND organisation_id = $1', [organisationId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM professeurs WHERE actif = true AND organisation_id = $1', [organisationId]),
      queryOne<{ count: string }>(`SELECT COUNT(*)::text as count FROM inscriptions WHERE organisation_id = $1 AND statut IN ('en_attente', 'contacte', 'rdv_fixe')`, [organisationId]),
      query<{ statut: string }>(
        'SELECT p.statut FROM presences p JOIN eleves e ON e.id = p.eleve_id WHERE p.date = $1 AND e.organisation_id = $2',
        [aujourdhui, organisationId]
      ),
    ]);

    const presents = presencesData.filter(p => p.statut === 'present').length;
    const absents = presencesData.filter(p => p.statut === 'absent').length;
    const retards = presencesData.filter(p => p.statut === 'retard').length;
    const total = presents + retards + absents;
    const tauxPresence = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;

    return {
      success: true,
      data: {
        totalEleves: parseInt(totalEleves?.count || '0'),
        totalClasses: parseInt(totalClasses?.count || '0'),
        totalProfesseurs: parseInt(totalProfesseurs?.count || '0'),
        inscriptionsEnAttente: parseInt(inscriptionsEnAttente?.count || '0'),
        presencesAujourdhui: { presents, absents, retards, total, tauxPresence },
      },
    };
  } catch (error) {
    logger.error('❌ Erreur getDashboardStats:', error);
    return { success: false, error: 'Impossible de récupérer les statistiques' };
  }
}

/**
 * Récupère l'évolution des présences sur les 30 derniers jours
 */
export async function getPresencesEvolution(): Promise<ActionResult<PresenceParJour[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const dateDebut = format(subDays(new Date(), 30), 'yyyy-MM-dd');
    const dateFin = format(new Date(), 'yyyy-MM-dd');

    const data = await query<{ date: string; statut: string }>(
      `SELECT p.date, p.statut
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       WHERE p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3
       ORDER BY p.date ASC`,
      [dateDebut, dateFin, organisationId]
    );

    // Grouper par date
    const groupedByDate: Record<string, PresenceParJour> = {};

    data.forEach((presence) => {
      if (!groupedByDate[presence.date]) {
        groupedByDate[presence.date] = { date: presence.date, presents: 0, absents: 0, retards: 0 };
      }
      if (presence.statut === 'present') groupedByDate[presence.date].presents++;
      else if (presence.statut === 'absent') groupedByDate[presence.date].absents++;
      else if (presence.statut === 'retard') groupedByDate[presence.date].retards++;
    });

    const result = Object.values(groupedByDate).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getPresencesEvolution:', error);
    return { success: true, data: [] };
  }
}

/**
 * Récupère le nombre d'absences par classe du mois en cours
 */
export async function getAbsencesParClasse(): Promise<ActionResult<AbsencesParClasse[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const dateDebut = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const dateFin = format(endOfMonth(new Date()), 'yyyy-MM-dd');

    const data = await query<{ classe_nom: string }>(
      `SELECT COALESCE(c.nom, 'Non affecté') as classe_nom
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.statut = 'absent' AND p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3`,
      [dateDebut, dateFin, organisationId]
    );

    // Grouper par classe
    const groupedByClasse: Record<string, number> = {};
    data.forEach((row) => {
      groupedByClasse[row.classe_nom] = (groupedByClasse[row.classe_nom] || 0) + 1;
    });

    const result = Object.entries(groupedByClasse)
      .map(([classe, absences]) => ({ classe, absences }))
      .sort((a, b) => b.absences - a.absences);

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getAbsencesParClasse:', error);
    return { success: true, data: [] };
  }
}

/**
 * Récupère la répartition des élèves par formule d'inscription
 */
export async function getRepartitionFormules(): Promise<ActionResult<RepartitionFormules[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const data = await query<{ formule_inscription: string }>(
      'SELECT formule_inscription FROM eleves WHERE actif = true AND organisation_id = $1',
      [organisationId]
    );

    // Grouper par formule
    const groupedByFormule: Record<string, number> = {};
    data.forEach((eleve) => {
      const formule = eleve.formule_inscription || 'Non défini';
      groupedByFormule[formule] = (groupedByFormule[formule] || 0) + 1;
    });

    const result = Object.entries(groupedByFormule)
      .map(([formule, count]) => ({ formule, count }))
      .sort((a, b) => b.count - a.count);

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getRepartitionFormules:', error);
    return { success: true, data: [] };
  }
}

/**
 * Récupère les alertes importantes
 */
export async function getAlertes(): Promise<ActionResult<Alerte[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const alertes: Alerte[] = [];
    const dateDebut = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const dateFin = format(new Date(), 'yyyy-MM-dd');

    // 1. Absences répétées (> 3 absences ce mois)
    const absencesData = await query<{ eleve_id: string; nom: string; prenom: string }>(
      `SELECT p.eleve_id, e.nom, e.prenom
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       WHERE p.statut = 'absent' AND p.justifie = false
         AND p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3`,
      [dateDebut, dateFin, organisationId]
    );

    // Grouper par élève
    const absencesParEleve: Record<string, { count: number; nom: string; prenom: string }> = {};
    absencesData.forEach((absence) => {
      const eleveId = absence.eleve_id;
      if (!absencesParEleve[eleveId]) {
        absencesParEleve[eleveId] = { count: 0, nom: absence.nom, prenom: absence.prenom };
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

    // 2. Inscriptions en attente
    const inscriptionsCount = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM inscriptions
       WHERE organisation_id = $1 AND statut IN ('en_attente', 'contacte')`,
      [organisationId]
    );

    const count = parseInt(inscriptionsCount?.count || '0');
    if (count > 0) {
      alertes.push({
        id: 'inscriptions-en-attente',
        type: 'inscription',
        severite: count >= 5 ? 'haute' : 'moyenne',
        titre: 'Inscriptions en attente',
        description: `${count} inscription${count > 1 ? 's' : ''} en attente de traitement`,
      });
    }

    // Trier par sévérité
    alertes.sort((a, b) => {
      const severiteOrder = { haute: 0, moyenne: 1, basse: 2 };
      return severiteOrder[a.severite] - severiteOrder[b.severite];
    });

    return { success: true, data: alertes };
  } catch (error) {
    logger.error('Erreur getAlertes:', error);
    return { success: false, error: 'Impossible de récupérer les alertes' };
  }
}

/**
 * Récupère la liste des classes pour les filtres
 */
export async function getClassesForFilter(): Promise<ActionResult<{ id: string; nom: string }[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const data = await query<{ id: string; nom: string }>(
      'SELECT id, nom FROM classes WHERE actif = true AND organisation_id = $1 ORDER BY nom',
      [organisationId]
    );

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getClassesForFilter:', error);
    return { success: false, error: 'Erreur récupération classes' };
  }
}

/**
 * Récupère l'évolution des présences avec filtres
 */
export async function getPresencesEvolutionFiltered(filters: DashboardFilters): Promise<ActionResult<PresenceParJour[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    let dateDebut: string;
    let dateFin: string = format(new Date(), 'yyyy-MM-dd');

    if (filters.dateDebut && filters.dateFin) {
      dateDebut = filters.dateDebut;
      dateFin = filters.dateFin;
    } else {
      switch (filters.periode) {
        case 'semaine': dateDebut = format(subDays(new Date(), 7), 'yyyy-MM-dd'); break;
        case 'trimestre': dateDebut = format(subDays(new Date(), 90), 'yyyy-MM-dd'); break;
        case 'annee': dateDebut = format(subDays(new Date(), 365), 'yyyy-MM-dd'); break;
        default: dateDebut = format(subDays(new Date(), 30), 'yyyy-MM-dd');
      }
    }

    let sql = `
      SELECT p.date, p.statut
      FROM presences p
      JOIN eleves e ON e.id = p.eleve_id
      WHERE p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3
    `;
    const params: unknown[] = [dateDebut, dateFin, organisationId];

    if (filters.classeId) {
      params.push(filters.classeId);
      sql += ` AND p.classe_id = $${params.length}`;
    }

    sql += ' ORDER BY p.date ASC';

    const data = await query<{ date: string; statut: string }>(sql, params);

    // Grouper par date
    const groupedByDate: Record<string, PresenceParJour> = {};
    data.forEach((presence) => {
      if (!groupedByDate[presence.date]) {
        groupedByDate[presence.date] = { date: presence.date, presents: 0, absents: 0, retards: 0 };
      }
      if (presence.statut === 'present') groupedByDate[presence.date].presents++;
      else if (presence.statut === 'absent') groupedByDate[presence.date].absents++;
      else if (presence.statut === 'retard') groupedByDate[presence.date].retards++;
    });

    const result = Object.values(groupedByDate).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getPresencesEvolutionFiltered:', error);
    return { success: true, data: [] };
  }
}

/**
 * Récupère les absences par classe avec filtres
 */
export async function getAbsencesParClasseFiltered(filters: DashboardFilters): Promise<ActionResult<AbsencesParClasse[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    let dateDebut: string;
    let dateFin: string = format(new Date(), 'yyyy-MM-dd');

    if (filters.dateDebut && filters.dateFin) {
      dateDebut = filters.dateDebut;
      dateFin = filters.dateFin;
    } else {
      dateDebut = format(startOfMonth(new Date()), 'yyyy-MM-dd');
      dateFin = format(endOfMonth(new Date()), 'yyyy-MM-dd');
    }

    let sql = `
      SELECT COALESCE(c.nom, 'Non affecté') as classe_nom
      FROM presences p
      JOIN eleves e ON e.id = p.eleve_id
      LEFT JOIN classes c ON c.id = p.classe_id
      WHERE p.statut = 'absent' AND p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3
    `;
    const params: unknown[] = [dateDebut, dateFin, organisationId];

    if (filters.classeId) {
      params.push(filters.classeId);
      sql += ` AND p.classe_id = $${params.length}`;
    }

    const data = await query<{ classe_nom: string }>(sql, params);

    // Grouper par classe
    const groupedByClasse: Record<string, number> = {};
    data.forEach((row) => {
      groupedByClasse[row.classe_nom] = (groupedByClasse[row.classe_nom] || 0) + 1;
    });

    const result = Object.entries(groupedByClasse)
      .map(([classe, absences]) => ({ classe, absences }))
      .sort((a, b) => b.absences - a.absences);

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getAbsencesParClasseFiltered:', error);
    return { success: true, data: [] };
  }
}

/**
 * Récupère le comparatif avec la période précédente
 */
export async function getComparatifPeriode(filters: DashboardFilters): Promise<ActionResult<ComparatifStats>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const now = new Date();
    let joursPeriode: number;

    switch (filters.periode) {
      case 'semaine': joursPeriode = 7; break;
      case 'trimestre': joursPeriode = 90; break;
      case 'annee': joursPeriode = 365; break;
      default: joursPeriode = 30;
    }

    const periodeActuelleDebut = format(subDays(now, joursPeriode), 'yyyy-MM-dd');
    const periodeActuelleFin = format(now, 'yyyy-MM-dd');
    const periodePrecedenteDebut = format(subDays(now, joursPeriode * 2), 'yyyy-MM-dd');
    const periodePrecedenteFin = format(subDays(now, joursPeriode + 1), 'yyyy-MM-dd');

    // Requêtes parallèles
    let sqlBase = `
      SELECT statut FROM presences p
      JOIN eleves e ON e.id = p.eleve_id
      WHERE p.date >= $1 AND p.date <= $2 AND e.organisation_id = $3
    `;

    const paramsActuelle: unknown[] = [periodeActuelleDebut, periodeActuelleFin, organisationId];
    const paramsPrecedente: unknown[] = [periodePrecedenteDebut, periodePrecedenteFin, organisationId];

    if (filters.classeId) {
      sqlBase += ' AND p.classe_id = $4';
      paramsActuelle.push(filters.classeId);
      paramsPrecedente.push(filters.classeId);
    }

    const [dataActuelle, dataPrecedente] = await Promise.all([
      query<{ statut: string }>(sqlBase, paramsActuelle),
      query<{ statut: string }>(sqlBase, paramsPrecedente),
    ]);

    const calculerStats = (data: { statut: string }[]) => {
      const presents = data.filter(p => p.statut === 'present').length;
      const absents = data.filter(p => p.statut === 'absent').length;
      const retards = data.filter(p => p.statut === 'retard').length;
      const total = presents + absents + retards;
      const taux = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;
      return { presents, absents, retards, total, taux };
    };

    const actuelle = calculerStats(dataActuelle);
    const precedente = calculerStats(dataPrecedente);

    const evolution = {
      presents: precedente.presents > 0 ? Math.round(((actuelle.presents - precedente.presents) / precedente.presents) * 100) : 0,
      absents: precedente.absents > 0 ? Math.round(((actuelle.absents - precedente.absents) / precedente.absents) * 100) : 0,
      retards: precedente.retards > 0 ? Math.round(((actuelle.retards - precedente.retards) / precedente.retards) * 100) : 0,
      taux: actuelle.taux - precedente.taux,
    };

    return {
      success: true,
      data: { periode_actuelle: actuelle, periode_precedente: precedente, evolution },
    };
  } catch (error) {
    logger.error('Erreur getComparatifPeriode:', error);
    return { success: false, error: 'Erreur comparatif' };
  }
}

/**
 * Récupère le détail des absences pour une classe
 */
export async function getAbsencesDetailClasse(classeId: string, filters?: DashboardFilters): Promise<ActionResult<{
  eleve: string;
  absences: number;
  justifiees: number;
  nonJustifiees: number;
}[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const dateDebut = filters?.dateDebut || format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const dateFin = filters?.dateFin || format(endOfMonth(new Date()), 'yyyy-MM-dd');

    const data = await query<{ eleve_id: string; prenom: string; nom: string; justifie: boolean }>(
      `SELECT p.eleve_id, e.prenom, e.nom, p.justifie
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       WHERE p.statut = 'absent' AND p.classe_id = $1
         AND p.date >= $2 AND p.date <= $3 AND e.organisation_id = $4`,
      [classeId, dateDebut, dateFin, organisationId]
    );

    // Grouper par élève
    const groupedByEleve: Record<string, { eleve: string; absences: number; justifiees: number; nonJustifiees: number }> = {};

    data.forEach((presence) => {
      const eleveId = presence.eleve_id;
      const eleveNom = `${presence.prenom} ${presence.nom}`;

      if (!groupedByEleve[eleveId]) {
        groupedByEleve[eleveId] = { eleve: eleveNom, absences: 0, justifiees: 0, nonJustifiees: 0 };
      }
      groupedByEleve[eleveId].absences++;
      if (presence.justifie) {
        groupedByEleve[eleveId].justifiees++;
      } else {
        groupedByEleve[eleveId].nonJustifiees++;
      }
    });

    const result = Object.values(groupedByEleve).sort((a, b) => b.absences - a.absences);

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getAbsencesDetailClasse:', error);
    return { success: false, error: 'Erreur récupération détails' };
  }
}

export type ClasseSansAppel = {
  id: string;
  nom: string;
  professeurs: string | null;
};

export type FileDattente = {
  inscriptions: number;
  justificatifs: number;
  absencesPrevenues: number;
  elevesSansClasse: number;
  classesSansAppel: ClasseSansAppel[];
};

/**
 * Ce qui reste a traiter aujourd'hui. Chaque compteur pointe vers la page
 * qui permet d'agir : le dashboard sert de file d'attente, pas de rapport.
 */
export async function getFileDattente(): Promise<ActionResult<FileDattente>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const aujourdhui = format(new Date(), 'yyyy-MM-dd');
    const jour = nomJour(new Date());

    const [inscriptions, justificatifs, absencesPrevenues, elevesSansClasse, classesSansAppel] =
      await Promise.all([
        queryOne<{ count: string }>(
          `SELECT COUNT(*)::text as count FROM inscriptions
           WHERE organisation_id = $1 AND statut IN ('en_attente', 'contacte', 'rdv_fixe')`,
          [organisationId]
        ),
        queryOne<{ count: string }>(
          `SELECT COUNT(*)::text as count FROM justifications
           WHERE organisation_id = $1 AND statut = 'en_attente'`,
          [organisationId]
        ),
        queryOne<{ count: string }>(
          `SELECT COUNT(*)::text as count FROM absences_prevues
           WHERE organisation_id = $1 AND statut = 'en_attente'`,
          [organisationId]
        ),
        queryOne<{ count: string }>(
          `SELECT COUNT(*)::text as count FROM eleves
           WHERE organisation_id = $1 AND actif = true AND classe_id IS NULL`,
          [organisationId]
        ),
        query<ClasseSansAppel>(
          `SELECT c.id, c.nom,
                  NULLIF(string_agg(DISTINCT p.prenom || ' ' || p.nom, ', '), '') as professeurs
           FROM classes c
           LEFT JOIN affectations_profs_classes apc ON apc.classe_id = c.id AND apc.actif = true
           LEFT JOIN professeurs p ON p.id = apc.professeur_id AND p.actif = true
           WHERE c.actif = true
             AND c.organisation_id = $1
             AND c.jours_semaine @> ARRAY[$2]::text[]
             AND NOT EXISTS (
               SELECT 1 FROM presences pr WHERE pr.classe_id = c.id AND pr.date = $3
             )
           GROUP BY c.id, c.nom
           ORDER BY c.nom`,
          [organisationId, jour, aujourdhui]
        ),
      ]);

    return {
      success: true,
      data: {
        inscriptions: parseInt(inscriptions?.count || '0'),
        justificatifs: parseInt(justificatifs?.count || '0'),
        absencesPrevenues: parseInt(absencesPrevenues?.count || '0'),
        elevesSansClasse: parseInt(elevesSansClasse?.count || '0'),
        classesSansAppel,
      },
    };
  } catch (error) {
    logger.error('❌ Erreur getFileDattente:', error);
    return { success: false, error: "Impossible de récupérer la file d'attente" };
  }
}
