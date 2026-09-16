const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

/** Nom du jour tel qu'il est stocke dans `classes.jours_semaine` et `horaires_par_jour`. */
export function nomJour(date: Date): string {
  return JOURS[date.getDay()];
}

type ClasseHoraires = {
  horaire_debut?: string | null;
  horaire_fin?: string | null;
  horaires_par_jour?: unknown;
};

/**
 * Resout l'horaire d'une classe pour un jour donne.
 * Les vrais horaires vivent dans `horaires_par_jour` (jsonb, cles capitalisees
 * type "Samedi") ; les colonnes `horaire_debut` / `horaire_fin` ne servent que
 * de repli et sont NULL en base. La comparaison ignore la casse : c'est ce qui
 * faisait echouer la resolution cote planning.
 */
export function horaireDuJour(
  classe: ClasseHoraires,
  jour: string
): { debut: string | null; fin: string | null } {
  const repli = {
    debut: classe.horaire_debut ?? null,
    fin: classe.horaire_fin ?? null,
  };

  if (!classe.horaires_par_jour) return repli;

  let horaires: Record<string, { debut?: string; fin?: string }>;
  try {
    horaires =
      typeof classe.horaires_par_jour === 'string'
        ? JSON.parse(classe.horaires_par_jour)
        : (classe.horaires_par_jour as Record<string, { debut?: string; fin?: string }>);
  } catch {
    return repli;
  }

  const cible = jour.toLowerCase();
  const cle = Object.keys(horaires).find((k) => k.toLowerCase() === cible);
  if (!cle) return repli;

  return {
    debut: horaires[cle]?.debut || repli.debut,
    fin: horaires[cle]?.fin || repli.fin,
  };
}
