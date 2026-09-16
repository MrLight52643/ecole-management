/**
 * Formater une date au format français
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formater une date avec l'heure
 */
export function formatDateTime(dateStr: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Date civile au format YYYY-MM-DD, dans le fuseau local (aujourd'hui par defaut).
 *
 * `toISOString()` renvoie la date UTC : entre minuit et 02:00 heure francaise,
 * elle designe encore la veille. Toute date metier (presence, seance, evaluation)
 * doit passer par ici.
 */
export function dateLocale(date: Date = new Date()): string {
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  const jour = String(date.getDate()).padStart(2, '0');
  return `${annee}-${mois}-${jour}`;
}
