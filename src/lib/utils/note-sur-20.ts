// '' : pas de note ; sinon nombre entre 0 et 20 (virgule acceptée)
export function lireNoteSur20(valeur: string | undefined): number | null | 'invalide' {
  const texte = (valeur ?? '').trim().replace(',', '.');
  if (!texte) return null;
  const note = Number(texte);
  return Number.isFinite(note) && note >= 0 && note <= 20 ? note : 'invalide';
}

export function formaterNoteSur20(note: number | string | null | undefined): string | null {
  if (note === null || note === undefined || note === '') return null;
  return `${Number(note).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}/20`;
}
