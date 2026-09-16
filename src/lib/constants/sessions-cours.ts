/**
 * Fenetres de pointage d'une session de cours, autour des horaires prevus.
 * Exemple pour un cours de 10h00 a 13h00 :
 *   - entree possible a partir de 09h45
 *   - arrivee jusqu'a 10h05 : pas de retard
 *   - sortie possible a partir de 12h45
 *   - non ferme a 13h05 : fermeture automatique
 */
export const OUVERTURE_POINTAGE_MIN = 15;
export const TOLERANCE_RETARD_MIN = 5;
export const FERMETURE_ANTICIPEE_MIN = 15;
export const FERMETURE_AUTO_MIN = 5;

/** Convertit "HH:MM" ou "HH:MM:SS" en minutes depuis minuit. */
export function enMinutes(heure: string): number {
  const [h, m] = heure.split(':').map(Number);
  return h * 60 + m;
}
