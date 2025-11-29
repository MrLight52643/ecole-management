import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

// =====================================================
// TYPES
// =====================================================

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
  eleve: { nom: string; prenom: string } | null;
  classe: { nom: string } | null;
};

type JustificationAvecDetails = {
  id: string;
  date_demande: string | null;
  statut: string | null;
  motif: string | null;
  eleve: { nom: string; prenom: string } | null;
  parent: { nom: string; prenom: string } | null;
  presence: { date: string | null } | null;
};

// =====================================================
// EXPORT PRÉSENCES
// =====================================================

/**
 * Exporte les présences d'une période au format Excel
 */
export function exportPresencesExcel(
  presences: PresenceAvecDetails[],
  options?: {
    fileName?: string;
    dateDebut?: string;
    dateFin?: string;
  }
): void {
  // Préparer les données pour Excel
  const data = presences.map(p => ({
    'Date': p.date ? format(new Date(p.date), 'dd/MM/yyyy', { locale: fr }) : '-',
    'Élève': p.eleve ? `${p.eleve.prenom} ${p.eleve.nom}` : '-',
    'Classe': p.classe?.nom || '-',
    'Statut': p.statut === 'present' ? 'Présent' :
      p.statut === 'absent' ? 'Absent' :
      p.statut === 'retard' ? 'Retard' : p.statut,
    'Justifié': p.justifie === true ? 'Oui' :
      p.justifie === false ? 'Non' : '-',
  }));

  // Créer le workbook
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);

  // Largeurs des colonnes
  ws['!cols'] = [
    { wch: 12 }, // Date
    { wch: 25 }, // Élève
    { wch: 20 }, // Classe
    { wch: 10 }, // Statut
    { wch: 10 }, // Justifié
  ];

  // Ajouter la feuille au workbook
  XLSX.utils.book_append_sheet(wb, ws, 'Présences');

  // Générer le nom de fichier
  const fileName = options?.fileName ||
    `presences_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`;

  // Télécharger le fichier
  XLSX.writeFile(wb, fileName);
}

// =====================================================
// EXPORT STATISTIQUES ÉLÈVES
// =====================================================

/**
 * Exporte les statistiques des élèves au format Excel
 */
export function exportStatistiquesElevesExcel(
  eleves: EleveAvecStats[],
  options?: {
    fileName?: string;
  }
): void {
  // Préparer les données pour Excel
  const data = eleves.map(e => ({
    'Nom': e.nom,
    'Prénom': e.prenom,
    'Classe': e.classe?.nom || 'Non affecté',
    'Présences': e.total_presences,
    'Absences': e.total_absences,
    'Retards': e.total_retards,
    'Taux de présence (%)': e.taux_presence,
  }));

  // Créer le workbook
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);

  // Largeurs des colonnes
  ws['!cols'] = [
    { wch: 20 }, // Nom
    { wch: 15 }, // Prénom
    { wch: 20 }, // Classe
    { wch: 12 }, // Présences
    { wch: 10 }, // Absences
    { wch: 10 }, // Retards
    { wch: 20 }, // Taux
  ];

  // Ajouter la feuille au workbook
  XLSX.utils.book_append_sheet(wb, ws, 'Statistiques');

  // Générer le nom de fichier
  const fileName = options?.fileName ||
    `stats_eleves_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`;

  // Télécharger le fichier
  XLSX.writeFile(wb, fileName);
}

// =====================================================
// EXPORT JUSTIFICATIONS
// =====================================================

/**
 * Exporte les justifications au format Excel
 */
export function exportJustificationsExcel(
  justifications: JustificationAvecDetails[],
  options?: {
    fileName?: string;
    dateDebut?: string;
    dateFin?: string;
  }
): void {
  // Préparer les données pour Excel
  const data = justifications.map(j => ({
    'Date demande': j.date_demande ?
      format(new Date(j.date_demande), 'dd/MM/yyyy HH:mm', { locale: fr }) : '-',
    'Élève': j.eleve ? `${j.eleve.prenom} ${j.eleve.nom}` : '-',
    'Parent': j.parent ? `${j.parent.prenom} ${j.parent.nom}` : '-',
    'Date absence': j.presence?.date ?
      format(new Date(j.presence.date), 'dd/MM/yyyy', { locale: fr }) : '-',
    'Statut': j.statut === 'en_attente' ? 'En attente' :
      j.statut === 'valide' ? 'Validée' :
      j.statut === 'refuse' ? 'Refusée' : j.statut,
    'Motif': j.motif || '-',
  }));

  // Créer le workbook
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);

  // Largeurs des colonnes
  ws['!cols'] = [
    { wch: 18 }, // Date demande
    { wch: 25 }, // Élève
    { wch: 25 }, // Parent
    { wch: 12 }, // Date absence
    { wch: 12 }, // Statut
    { wch: 50 }, // Motif
  ];

  // Ajouter la feuille au workbook
  XLSX.utils.book_append_sheet(wb, ws, 'Justifications');

  // Générer le nom de fichier
  const fileName = options?.fileName ||
    `justifications_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`;

  // Télécharger le fichier
  XLSX.writeFile(wb, fileName);
}

// =====================================================
// EXPORT RAPPORT MENSUEL PRÉSENCES
// =====================================================

/**
 * Génère un rapport mensuel de présences détaillé au format Excel
 */
export function exportRapportMensuelExcel(
  presences: PresenceAvecDetails[],
  stats: {
    total_presences: number;
    total_absences: number;
    total_retards: number;
    taux_presence: number;
  },
  mois: string, // Format: "Janvier 2025"
  options?: {
    fileName?: string;
  }
): void {
  const wb = XLSX.utils.book_new();

  // === FEUILLE 1: Résumé ===
  const resumeData = [
    ['Rapport Mensuel de Présences'],
    ['Mois:', mois],
    [''],
    ['Statistiques Globales:'],
    ['Total présences:', stats.total_presences],
    ['Total absences:', stats.total_absences],
    ['Total retards:', stats.total_retards],
    ['Taux de présence:', `${stats.taux_presence}%`],
  ];
  const wsResume = XLSX.utils.aoa_to_sheet(resumeData);
  wsResume['!cols'] = [{ wch: 25 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, wsResume, 'Résumé');

  // === FEUILLE 2: Détail présences ===
  const detailData = presences.map(p => ({
    'Date': p.date ? format(new Date(p.date), 'dd/MM/yyyy', { locale: fr }) : '-',
    'Élève': p.eleve ? `${p.eleve.prenom} ${p.eleve.nom}` : '-',
    'Classe': p.classe?.nom || '-',
    'Statut': p.statut === 'present' ? 'Présent' :
      p.statut === 'absent' ? 'Absent' :
      p.statut === 'retard' ? 'Retard' : p.statut,
    'Justifié': p.justifie === true ? 'Oui' :
      p.justifie === false ? 'Non' : '-',
  }));

  const wsDetail = XLSX.utils.json_to_sheet(detailData);
  wsDetail['!cols'] = [
    { wch: 12 }, // Date
    { wch: 25 }, // Élève
    { wch: 20 }, // Classe
    { wch: 10 }, // Statut
    { wch: 10 }, // Justifié
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Détails');

  // Générer le nom de fichier
  const fileName = options?.fileName ||
    `rapport_${mois.replace(' ', '_')}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;

  // Télécharger le fichier
  XLSX.writeFile(wb, fileName);
}
