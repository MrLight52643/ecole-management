import { SOURATES } from '@/lib/data/sourates';
import type { PlageSourate } from '@/lib/actions/recitations';
import { sourateSuivanteParcours, type SensPalier1 } from '@/lib/helpers/paliers-coran';
import { dateLocale } from '@/lib/utils/dates';

/**
 * Propose la suite juste après le dernier verset récité, sur la même longueur
 * que la plage qui vient d'être récitée (le rythme réel de l'élève).
 * La sourate suivante respecte l'ordre des paliers.
 * Retourne null à la fin du parcours.
 */
export function calculerPlageSuivante(
  plageRecitee: {
    sourateDebutNumero: number;
    sourateFinNumero: number;
    versetDebut: number;
    versetFin: number;
  },
  longueurForcee?: number,
  sensPalier1?: SensPalier1
): PlageSourate | null {
  const sourateRecitee = SOURATES.find((s) => s.numero === plageRecitee.sourateFinNumero);
  if (!sourateRecitee) return null;

  let numeroSuivant: number;
  let versetDebut: number;

  if (plageRecitee.versetFin < sourateRecitee.nombre_versets) {
    numeroSuivant = sourateRecitee.numero;
    versetDebut = plageRecitee.versetFin + 1;
  } else {
    const suivante = sourateSuivanteParcours(
      plageRecitee.sourateDebutNumero,
      sourateRecitee.numero,
      sensPalier1
    );
    if (suivante === null) return null;
    numeroSuivant = suivante;
    versetDebut = 1;
  }

  const sourateSuivante = SOURATES.find((s) => s.numero === numeroSuivant);
  if (!sourateSuivante) return null;

  const longueur =
    longueurForcee ??
    (plageRecitee.sourateDebutNumero === plageRecitee.sourateFinNumero
      ? Math.max(1, plageRecitee.versetFin - plageRecitee.versetDebut + 1)
      : 10);

  const versetFin = Math.min(versetDebut + longueur - 1, sourateSuivante.nombre_versets);

  return {
    sourateDebutNumero: sourateSuivante.numero,
    sourateDebutNom: sourateSuivante.nom_francais,
    sourateFinNumero: sourateSuivante.numero,
    sourateFinNom: sourateSuivante.nom_francais,
    versetDebut,
    versetFin,
  };
}

export function resumePlage(plage: PlageSourate): string {
  return plage.sourateDebutNumero === plage.sourateFinNumero
    ? `${plage.sourateDebutNom} ${plage.versetDebut}-${plage.versetFin}`
    : `${plage.sourateDebutNom} v.${plage.versetDebut} → ${plage.sourateFinNom} v.${plage.versetFin}`;
}

export function dansSeptJours(): string {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return dateLocale(date);
}
