import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dateLocale } from '@/lib/utils/dates';

type EleveData = {
  prenom: string;
  nom: string;
  date_naissance: string | Date;
  lieu_naissance?: string | null;
  sexe: string;
  classe?: { nom: string } | null;
  formule_inscription: string;
  date_inscription: string | Date;
  // Informations tuteur/parents
  nom_tuteur?: string;
  prenom_tuteur?: string;
  telephone_tuteur?: string;
  telephone_tuteur_2?: string | null;
  telephone_maman?: string | null;
  email_tuteur?: string | null;
  adresse?: string;
  code_postal?: string | null;
  ville?: string | null;
  // Informations complémentaires
  situation_parents?: string | null;
  nombre_freres_soeurs?: number | null;
  handicap?: string | null;
  allergies?: string | null;
  autorisation_sortie?: boolean;
  autorisation_photo?: boolean;
  photo_url?: string | null;
  assurance_url?: string | null;
  besoin_prise_en_charge?: boolean;
};

type PresenceStats = {
  total: number;
  presents: number;
  absents: number;
  retards: number;
  tauxPresence: number;
};

type ComportementData = {
  solde: number;
  totalDeduit: number;
  deductions: Array<{
    motif: string;
    points_deduits: number;
    date_deduction: string;
    remarque: string | null;
  }>;
  punitions: Array<{
    type_punition: string;
    description: string;
    statut: string | null;
    seuil_atteint: number;
    date_punition: string;
  }>;
};

type RecitationsData = Array<{
  sourate_nom: string;
  sourate_numero: number;
  verset_debut: number;
  verset_fin: number;
  note: string;
  date_recitation: string;
  type_seance: string;
}>;

type DonneesSupplementaires = {
  evaluations: Array<{
    date_evaluation: string;
    appreciation: string;
    commentaire: string | null;
  }>;
  devoirs: Array<{
    titre: string;
    description: string | null;
    note: string | null;
    deadline: string | null;
  }>;
  professeurNom: string | null;
  organisationNom: string | null;
  justifications: Array<{
    motif: string;
    statut: string | null;
    date_demande: string | null;
  }>;
};

export async function genererBilanElevePDF(
  eleve: EleveData,
  presences: PresenceStats,
  comportement: ComportementData,
  recitations: RecitationsData,
  donneesSupplementaires?: DonneesSupplementaires
) {
  const doc = new jsPDF();

  // Configuration
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let yPosition = 15;

  // Couleurs
  const couleurPrimaire: [number, number, number] = [41, 128, 185]; // Bleu
  const couleurSecondaire: [number, number, number] = [39, 174, 96]; // Vert
  const couleurWarning: [number, number, number] = [243, 156, 18]; // Orange
  const couleurDanger: [number, number, number] = [231, 76, 60]; // Rouge

  // ============================================
  // EN-TÊTE AVEC ORGANISATION
  // ============================================
  if (donneesSupplementaires?.organisationNom) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 100, 100);
    doc.text(donneesSupplementaires.organisationNom.toUpperCase(), pageWidth / 2, yPosition, { align: 'center' });
    yPosition += 8;
  }

  // Titre principal
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text('BULLETIN SCOLAIRE', pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 10;
  doc.setFontSize(16);
  doc.setFont('helvetica', 'normal');
  doc.text(`${eleve.prenom} ${eleve.nom}`, pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 8;
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Édité le ${new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}`, pageWidth / 2, yPosition, { align: 'center' });

  // Ligne de séparation
  yPosition += 5;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, yPosition, pageWidth - margin, yPosition);
  yPosition += 10;

  // ============================================
  // SECTION 1: IDENTITÉ DE L'ÉLÈVE
  // ============================================
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...couleurPrimaire);
  doc.text('IDENTITÉ DE L\'ÉLÈVE', margin, yPosition);
  yPosition += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);

  const age = calculerAge(eleve.date_naissance);
  const identiteData = [
    ['Nom complet', `${eleve.prenom} ${eleve.nom}`],
    ['Date de naissance', `${formatDate(eleve.date_naissance)} (${age} ans)`],
    ['Lieu de naissance', eleve.lieu_naissance || 'Non renseigné'],
    ['Sexe', eleve.sexe === 'M' ? 'Masculin' : 'Féminin'],
    ['Classe', eleve.classe?.nom || 'Non affecté'],
    ['Formule', eleve.formule_inscription],
    ['Date d\'inscription', formatDate(eleve.date_inscription)],
  ];

  if (donneesSupplementaires?.professeurNom) {
    identiteData.push(['Professeur', donneesSupplementaires.professeurNom]);
  }

  autoTable(doc, {
    startY: yPosition,
    body: identiteData,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 50 },
      1: { cellWidth: 'auto' },
    },
  });

  yPosition = (doc as any).lastAutoTable.finalY + 10;

  // ============================================
  // SECTION 2: INFORMATIONS PARENTS/TUTEURS
  // ============================================
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...couleurPrimaire);
  doc.text('INFORMATIONS PARENTS / TUTEURS', margin, yPosition);
  yPosition += 8;

  const parentsData: string[][] = [];

  if (eleve.nom_tuteur && eleve.prenom_tuteur) {
    parentsData.push(['Tuteur principal', `${eleve.prenom_tuteur} ${eleve.nom_tuteur}`]);
  }
  if (eleve.telephone_tuteur) {
    parentsData.push(['Téléphone père', eleve.telephone_tuteur]);
  }
  if (eleve.telephone_tuteur_2) {
    parentsData.push(['Téléphone 2', eleve.telephone_tuteur_2]);
  }
  if (eleve.telephone_maman) {
    parentsData.push(['Téléphone mère', eleve.telephone_maman]);
  }
  if (eleve.email_tuteur) {
    parentsData.push(['Email', eleve.email_tuteur]);
  }
  if (eleve.adresse) {
    const adresseComplete = [eleve.adresse, eleve.code_postal, eleve.ville].filter(Boolean).join(', ');
    parentsData.push(['Adresse', adresseComplete]);
  }
  if (eleve.situation_parents) {
    parentsData.push(['Situation familiale', eleve.situation_parents]);
  }
  if (eleve.nombre_freres_soeurs !== null && eleve.nombre_freres_soeurs !== undefined) {
    parentsData.push(['Frères/Sœurs', eleve.nombre_freres_soeurs.toString()]);
  }

  if (parentsData.length > 0) {
    autoTable(doc, {
      startY: yPosition,
      body: parentsData,
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 50 },
        1: { cellWidth: 'auto' },
      },
    });
    yPosition = (doc as any).lastAutoTable.finalY + 10;
  } else {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(150, 150, 150);
    doc.text('Aucune information parent renseignée', margin, yPosition);
    yPosition += 10;
  }

  // ============================================
  // SECTION 3: INFORMATIONS COMPLÉMENTAIRES
  // ============================================
  const infosComplementaires: string[][] = [];

  if (eleve.handicap) {
    infosComplementaires.push(['Handicap', eleve.handicap]);
  }
  if (eleve.allergies) {
    infosComplementaires.push(['Allergies', eleve.allergies]);
  }
  infosComplementaires.push(['Autorisation sortie', eleve.autorisation_sortie ? 'Oui' : 'Non']);
  infosComplementaires.push(['Autorisation photo', eleve.autorisation_photo ? 'Oui' : 'Non']);
  infosComplementaires.push(['Assurance', eleve.assurance_url ? 'Document fourni' : 'Non fourni']);
  if (eleve.besoin_prise_en_charge) {
    infosComplementaires.push(['Prise en charge', 'Besoin de prise en charge']);
  }

  if (infosComplementaires.length > 0) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...couleurPrimaire);
    doc.text('INFORMATIONS COMPLÉMENTAIRES', margin, yPosition);
    yPosition += 8;

    autoTable(doc, {
      startY: yPosition,
      body: infosComplementaires,
      theme: 'plain',
      styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 50 },
        1: { cellWidth: 'auto' },
      },
    });
    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // Vérifier si on doit passer à une nouvelle page
  if (yPosition > 240) {
    doc.addPage();
    yPosition = 20;
  }

  // ============================================
  // SECTION 4: PRÉSENCES
  // ============================================
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...couleurSecondaire);
  doc.text('PRÉSENCES (30 derniers jours)', margin, yPosition);
  yPosition += 8;

  autoTable(doc, {
    startY: yPosition,
    head: [['Statistique', 'Valeur', 'Détail']],
    body: [
      ['Total cours', presences.total.toString(), 'Nombre de cours'],
      ['Présences', presences.presents.toString(), `${presences.total > 0 ? Math.round((presences.presents / presences.total) * 100) : 0}% du total`],
      ['Absences', presences.absents.toString(), presences.absents > 0 ? 'A surveiller' : 'Excellent'],
      ['Retards', presences.retards.toString(), presences.retards > 3 ? 'Nombreux' : 'Acceptable'],
      ['Taux de présence', `${presences.tauxPresence}%`, presences.tauxPresence >= 90 ? 'Tres bien' : presences.tauxPresence >= 75 ? 'A ameliorer' : 'Insuffisant'],
    ],
    theme: 'grid',
    headStyles: { fillColor: couleurSecondaire, textColor: 255 },
    styles: { fontSize: 10 },
  });

  yPosition = (doc as any).lastAutoTable.finalY + 10;

  // Justifications validées
  if (donneesSupplementaires?.justifications && donneesSupplementaires.justifications.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Absences justifiées:', margin, yPosition);
    yPosition += 6;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Motif']],
      body: donneesSupplementaires.justifications.map(j => [
        j.date_demande ? formatDate(j.date_demande) : '-',
        j.motif,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [150, 150, 150] },
      styles: { fontSize: 9 },
    });
    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // Vérifier si on doit passer à une nouvelle page
  if (yPosition > 200) {
    doc.addPage();
    yPosition = 20;
  }

  // ============================================
  // SECTION 5: COMPORTEMENT
  // ============================================
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...couleurWarning);
  doc.text('COMPORTEMENT', margin, yPosition);
  yPosition += 8;

  // Indicateur visuel du solde
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);

  const soldeColor = comportement.solde >= 80 ? couleurSecondaire : comportement.solde >= 50 ? couleurWarning : couleurDanger;
  doc.text(`Solde actuel: `, margin, yPosition);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...soldeColor);
  doc.text(`${comportement.solde}/100 points`, margin + 30, yPosition);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  yPosition += 6;
  doc.text(`Total déduit sur la période: ${comportement.totalDeduit} points`, margin, yPosition);

  yPosition += 10;

  if (comportement.deductions.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Historique des déductions:', margin, yPosition);
    yPosition += 6;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Motif', 'Points', 'Remarque']],
      body: comportement.deductions.map(d => [
        formatDate(d.date_deduction),
        d.motif,
        `-${d.points_deduits}`,
        d.remarque || '-',
      ]),
      theme: 'striped',
      headStyles: { fillColor: couleurDanger, textColor: 255 },
      styles: { fontSize: 9 },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  if (comportement.punitions.length > 0) {
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Punitions:', margin, yPosition);
    yPosition += 6;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Type', 'Description', 'Statut']],
      body: comportement.punitions.map(p => [
        formatDate(p.date_punition),
        p.type_punition,
        p.description.length > 40 ? p.description.substring(0, 40) + '...' : p.description,
        p.statut || 'N/A',
      ]),
      theme: 'striped',
      headStyles: { fillColor: couleurWarning, textColor: 255 },
      styles: { fontSize: 9 },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // Vérifier si on doit passer à une nouvelle page
  if (yPosition > 180) {
    doc.addPage();
    yPosition = 20;
  }

  // ============================================
  // SECTION 6: RÉCITATIONS ET RÉVISIONS CORAN
  // ============================================
  // Traduire les notes
  const traduireNote = (note: string) => {
    const traductions: Record<string, string> = {
      'a_refaire': 'À refaire',
      'assez_bien': 'Assez bien',
      'bien': 'Bien',
      'tres_bien': 'Très bien',
      'excellent': 'Excellent',
    };
    return traductions[note] || note;
  };

  const sections = [
    { titre: 'RÉCITATIONS CORAN', lignes: recitations.filter(r => r.type_seance !== 'revision') },
    { titre: 'RÉVISIONS CORAN', lignes: recitations.filter(r => r.type_seance === 'revision') },
  ];

  for (const section of sections) {
    if (section.lignes.length === 0) continue;

    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...couleurSecondaire);
    doc.text(section.titre, margin, yPosition);
    yPosition += 8;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Sourate', 'Versets', 'Appréciation']],
      body: section.lignes.map(r => [
        formatDate(r.date_recitation),
        `${r.sourate_numero}. ${r.sourate_nom}`,
        `${r.verset_debut} - ${r.verset_fin}`,
        traduireNote(r.note),
      ]),
      theme: 'grid',
      headStyles: { fillColor: couleurSecondaire, textColor: 255 },
      styles: { fontSize: 9 },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // Vérifier si on doit passer à une nouvelle page
  if (yPosition > 180) {
    doc.addPage();
    yPosition = 20;
  }

  // ============================================
  // SECTION 7: ÉVALUATIONS ARABE
  // ============================================
  if (donneesSupplementaires?.evaluations && donneesSupplementaires.evaluations.length > 0) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...couleurPrimaire);
    doc.text('ÉVALUATIONS ARABE', margin, yPosition);
    yPosition += 8;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Appréciation', 'Commentaire']],
      body: donneesSupplementaires.evaluations.map(e => [
        formatDate(e.date_evaluation),
        e.appreciation,
        e.commentaire ? (e.commentaire.length > 50 ? e.commentaire.substring(0, 50) + '...' : e.commentaire) : '-',
      ]),
      theme: 'grid',
      headStyles: { fillColor: couleurPrimaire, textColor: 255 },
      styles: { fontSize: 9 },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // Vérifier si on doit passer à une nouvelle page
  if (yPosition > 180) {
    doc.addPage();
    yPosition = 20;
  }

  // ============================================
  // SECTION 8: DEVOIRS
  // ============================================
  if (donneesSupplementaires?.devoirs && donneesSupplementaires.devoirs.length > 0) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...couleurPrimaire);
    doc.text('DEVOIRS ASSIGNÉS', margin, yPosition);
    yPosition += 8;

    autoTable(doc, {
      startY: yPosition,
      head: [['Titre', 'Description', 'Date limite', 'Note']],
      body: donneesSupplementaires.devoirs.map(d => [
        d.titre,
        d.description ? (d.description.length > 30 ? d.description.substring(0, 30) + '...' : d.description) : '-',
        d.deadline ? formatDate(d.deadline) : 'Non définie',
        d.note || '-',
      ]),
      theme: 'grid',
      headStyles: { fillColor: couleurPrimaire, textColor: 255 },
      styles: { fontSize: 9 },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  // ============================================
  // PIED DE PAGE
  // ============================================
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(150, 150, 150);

    // Numéro de page
    doc.text(
      `Page ${i} sur ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );

    // Nom de l'organisation en bas
    if (donneesSupplementaires?.organisationNom) {
      doc.text(
        donneesSupplementaires.organisationNom,
        margin,
        doc.internal.pageSize.getHeight() - 10
      );
    }

    // Date d'édition
    doc.text(
      `Édité le ${new Date().toLocaleDateString('fr-FR')}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'right' }
    );
  }

  // Télécharger
  const fileName = `bulletin_${eleve.prenom}_${eleve.nom}_${dateLocale()}.pdf`;
  doc.save(fileName);
}

function calculerAge(dateNaissance: string | Date): number {
  const birthDate = dateNaissance instanceof Date ? dateNaissance : new Date(dateNaissance);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

function formatDate(date: string | Date): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}
