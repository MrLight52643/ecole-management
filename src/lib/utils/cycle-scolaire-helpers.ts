/**
 * Fonctions utilitaires pour le cycle scolaire
 * Ces fonctions sont synchrones et ne nécessitent pas d'être des Server Actions
 */

/**
 * Vérifier si nous sommes dans la période de réinscription (mars-août)
 */
export function isPeriodeReinscription(): boolean {
  const now = new Date();
  const month = now.getMonth() + 1; // 1-12
  return month >= 3 && month <= 8; // Mars à Août
}

/**
 * Vérifier si nous sommes en fin de cycle (août)
 */
export function isFinCycle(): boolean {
  const now = new Date();
  const month = now.getMonth() + 1;
  return month === 8; // Août
}
