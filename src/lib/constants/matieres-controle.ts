export const MATIERES_CONTROLE = [
  { value: 'tuhfat_al_atfal', label: 'Tuhfat al-Atfal', arabe: 'تحفة الأطفال' },
  { value: 'muqaddima_jazariyya', label: 'Muqaddima Jazariyya', arabe: 'المقدمة الجزرية' },
  { value: 'hadiths_nawawi', label: '40 hadiths Nawawi', arabe: 'الأربعون النووية' },
  { value: 'tajweed_ecrit', label: 'Tajweed écrit', arabe: 'التجويد الكتابي' },
  { value: 'coran', label: 'Coran', arabe: 'القرآن' },
  { value: 'duaa', label: 'Duaa', arabe: 'الأدعية' },
] as const;

export type MatiereControle = (typeof MATIERES_CONTROLE)[number]['value'];

export const NOTE_MAX_CONTROLE = 20;

const LIBELLES = Object.fromEntries(MATIERES_CONTROLE.map((m) => [m.value, m.label]));

export function libelleMatiere(matiere: string): string {
  return LIBELLES[matiere] ?? matiere;
}

export function estMatiereControle(valeur: string): valeur is MatiereControle {
  return valeur in LIBELLES;
}
