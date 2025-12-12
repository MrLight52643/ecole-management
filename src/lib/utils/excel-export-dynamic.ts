/**
 * Wrapper avec dynamic import pour xlsx
 * Charge la lib uniquement quand nécessaire (~200KB économisés sur le bundle initial)
 */

type EleveAvecStats = {
  id: string;
  nom: string;
  prenom: string;
  classe?: { nom: string } | null;
  total_presences: number;
  total_absences: number;
  total_retards: number;
  taux_presence: number;
};

type PresenceAvecDetails = {
  id: string;
  date: string;
  statut: string;
  justifie: boolean | null;
  eleve?: {
    nom: string;
    prenom: string;
    classe?: { nom: string };
  };
};

type JustificationAvecDetails = {
  id: string;
  date_demande: string | null;
  statut: string | null;
  motif: string | null;
  eleve: { nom: string; prenom: string } | null;
  presence: { date: string | null } | null;
};

/**
 * Exporte les présences au format Excel (lazy loaded)
 */
export async function exportPresencesExcel(
  presences: PresenceAvecDetails[],
  options?: {
    fileName?: string;
    dateDebut?: string;
    dateFin?: string;
  }
): Promise<void> {
  const { exportPresencesExcel: exportFn } = await import('./excel-export');
  return exportFn(presences, options);
}

/**
 * Exporte les statistiques élèves au format Excel (lazy loaded)
 */
export async function exportStatistiquesElevesExcel(
  eleves: EleveAvecStats[],
  options?: {
    fileName?: string;
  }
): Promise<void> {
  const { exportStatistiquesElevesExcel: exportFn } = await import('./excel-export');
  return exportFn(eleves, options);
}

/**
 * Exporte les justifications au format Excel (lazy loaded)
 */
export async function exportJustificationsExcel(
  justifications: JustificationAvecDetails[],
  options?: {
    fileName?: string;
    dateDebut?: string;
    dateFin?: string;
  }
): Promise<void> {
  const { exportJustificationsExcel: exportFn } = await import('./excel-export');
  return exportFn(justifications, options);
}

/**
 * Exporte le rapport mensuel au format Excel (lazy loaded)
 */
export async function exportRapportMensuelExcel(
  presences: PresenceAvecDetails[],
  stats: {
    total_presences: number;
    total_absences: number;
    total_retards: number;
    taux_presence: number;
  },
  mois: string,
  options?: {
    fileName?: string;
  }
): Promise<void> {
  const { exportRapportMensuelExcel: exportFn } = await import('./excel-export');
  return exportFn(presences, stats, mois, options);
}
