import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type EleveData = {
  prenom: string;
  nom: string;
  date_naissance: string;
  sexe: string;
  classe?: { nom: string } | null;
  formule_inscription: string;
  date_inscription: string;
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
}>;

export async function genererBilanElevePDF(
  eleve: EleveData,
  presences: PresenceStats,
  comportement: ComportementData,
  recitations: RecitationsData
) {
  const doc = new jsPDF();

  // Configuration
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let yPosition = 20;

  // En-tête
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('BILAN ÉLÈVE', pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 10;
  doc.setFontSize(16);
  doc.text(`${eleve.prenom} ${eleve.nom}`, pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 15;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date d'édition: ${new Date().toLocaleDateString('fr-FR')}`, pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 15;

  // Section Identité
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('IDENTITÉ', margin, yPosition);
  yPosition += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const age = calculerAge(eleve.date_naissance);
  doc.text(`Date de naissance: ${formatDate(eleve.date_naissance)} (${age} ans)`, margin, yPosition);
  yPosition += 6;
  doc.text(`Sexe: ${eleve.sexe === 'M' ? 'Masculin' : 'Féminin'}`, margin, yPosition);
  yPosition += 6;
  doc.text(`Classe: ${eleve.classe?.nom || 'Non affecté'}`, margin, yPosition);
  yPosition += 6;
  doc.text(`Formule: ${eleve.formule_inscription}`, margin, yPosition);
  yPosition += 6;
  doc.text(`Date d'inscription: ${formatDate(eleve.date_inscription)}`, margin, yPosition);

  yPosition += 15;

  // Section Présences
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('PRÉSENCES (30 derniers jours)', margin, yPosition);
  yPosition += 8;

  autoTable(doc, {
    startY: yPosition,
    head: [['Statistique', 'Valeur']],
    body: [
      ['Total cours', presences.total.toString()],
      ['Présents', presences.presents.toString()],
      ['Absents', presences.absents.toString()],
      ['Retards', presences.retards.toString()],
      ['Taux de présence', `${presences.tauxPresence}%`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [66, 139, 202] },
  });

  yPosition = (doc as any).lastAutoTable.finalY + 15;

  // Section Comportement
  if (yPosition > 250) {
    doc.addPage();
    yPosition = 20;
  }

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('COMPORTEMENT', margin, yPosition);
  yPosition += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Solde actuel: ${comportement.solde}/100 points`, margin, yPosition);
  yPosition += 6;
  doc.text(`Total déduit: ${comportement.totalDeduit} points`, margin, yPosition);

  yPosition += 10;

  if (comportement.deductions.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Déductions récentes:', margin, yPosition);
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
      headStyles: { fillColor: [220, 53, 69] },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 10;
  }

  if (comportement.punitions.length > 0) {
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Punitions:', margin, yPosition);
    yPosition += 6;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Type', 'Description', 'Statut']],
      body: comportement.punitions.map(p => [
        formatDate(p.date_punition),
        p.type_punition,
        p.description,
        p.statut || 'N/A',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [255, 159, 64] },
    });

    yPosition = (doc as any).lastAutoTable.finalY + 15;
  }

  // Section Récitations Coran
  if (recitations.length > 0) {
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('RÉCITATIONS CORAN', margin, yPosition);
    yPosition += 8;

    autoTable(doc, {
      startY: yPosition,
      head: [['Date', 'Sourate', 'Versets', 'Note']],
      body: recitations.map(r => [
        formatDate(r.date_recitation),
        `${r.sourate_numero}. ${r.sourate_nom}`,
        `${r.verset_debut}-${r.verset_fin}`,
        r.note,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [40, 167, 69] },
    });
  }

  // Pied de page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.text(
      `Page ${i} sur ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Télécharger
  const fileName = `bilan_${eleve.prenom}_${eleve.nom}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

function calculerAge(dateNaissance: string): number {
  const birthDate = new Date(dateNaissance);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}
