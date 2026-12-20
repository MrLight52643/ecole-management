export const MATIERES_CONTROLE = [
  { value: 'tuhfat_al_atfal', label: 'Tuhfat al-Atfal', arabe: 'تحفة الأطفال' },
  { value: 'muqaddima_jazariyya', label: 'Muqaddima Jazariyya', arabe: 'المقدمة الجزرية' },
  { value: 'hadiths_nawawi', label: '40 hadiths Nawawi', arabe: 'الأربعون النووية' },
  { value: 'tajweed_ecrit', label: 'Tajweed écrit', arabe: 'التجويد الكتابي' },
  { value: 'coran', label: 'Coran', arabe: 'القرآن' },
  { value: 'duaa', label: 'Duaa', arabe: 'الأدعية' },
] as const;

// Matière dont la note peut se détailler en questions, évaluée sur un nombre de hesb
export const MATIERE_CORAN = 'coran';
export const QUESTIONS_CORAN_MAX = 50;
export const UNITE_CORAN = 'hesb';

export type QuestionCoran = { points_max: number; note: number };

// Note de tajwid du Coran : à part, hors moyenne, barème propre à chaque élève, désactivable
export const BAREME_TAJWID_DEFAUT = 5;

export type TajwidCoran = { actif: boolean; bareme: number; note: number | null };

// Barème par défaut d'une matière, et base des moyennes ramenées sur 20
export const NOTE_MAX_CONTROLE = 20;
export const BAREME_MAX_CONTROLE = 100;

export const UNITES_RECITATION = [
  { value: 'vers', label: 'Vers', singulier: 'vers' },
  { value: 'hadiths', label: 'Hadiths', singulier: 'hadith' },
  { value: 'hesb', label: 'Hesb', singulier: 'hesb' },
] as const;

export type UniteRecitation = (typeof UNITES_RECITATION)[number]['value'];

export type ConfigMatiere = { bareme: number; unite: UniteRecitation | null; bareme_tajwid?: number };

export type ConfigMatieres = Record<string, ConfigMatiere>;

// Le Coran est toujours évalué sur un nombre de hesb
export function configMatiere(config: ConfigMatieres, matiere: string): ConfigMatiere {
  const reglage = config[matiere] ?? { bareme: NOTE_MAX_CONTROLE, unite: null };
  if (matiere !== MATIERE_CORAN) return reglage;
  return { ...reglage, unite: UNITE_CORAN, bareme_tajwid: reglage.bareme_tajwid ?? BAREME_TAJWID_DEFAUT };
}

export function libelleRecites(nombre: number, unite: UniteRecitation): string {
  const u = UNITES_RECITATION.find((x) => x.value === unite)!;
  return `${nombre} ${nombre > 1 ? u.value : u.singulier}`;
}

const LIBELLES = Object.fromEntries(MATIERES_CONTROLE.map((m) => [m.value, m.label]));

export function libelleMatiere(matiere: string): string {
  return LIBELLES[matiere] ?? matiere;
}

export function estMatiereStandard(valeur: string): boolean {
  return valeur in LIBELLES;
}
