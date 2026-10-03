/**
 * Génère un lien WhatsApp avec message pré-rempli
 * Format requis par wa.me : indicatif pays + numéro SANS le symbole +
 * Exemple : 33612345678 (pas +33, pas 0612...)
 */
export function generateWhatsAppLink(
  phoneNumber: string,
  message: string
): string {
  // Vérifier que le numéro n'est pas vide
  if (!phoneNumber || phoneNumber.trim() === '') {
    return '#';
  }

  // Nettoyer le numéro (retirer espaces, tirets, points, parenthèses)
  let cleanPhone = phoneNumber.replace(/[\s\-().]/g, '');

  // Vérifier qu'il reste au moins des chiffres
  if (!cleanPhone || cleanPhone.length === 0) {
    return '#';
  }

  // Convertir format français en international
  // Si commence par 0 (ex: 0612345678) → remplacer par 33 (ex: 33612345678)
  if (cleanPhone.startsWith('0')) {
    cleanPhone = '33' + cleanPhone.substring(1);
  }

  // Retirer le + si présent (wa.me n'accepte PAS le +)
  // Ex: +33612345678 → 33612345678
  cleanPhone = cleanPhone.replace(/^\+/, '');

  // Sans message pré-rempli : ouvrir simplement la conversation
  if (!message) {
    return `https://wa.me/${cleanPhone}`;
  }

  // Encoder le message pour l'URL
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

/**
 * Message d'absence envoyé aux parents (côté arabe)
 * @param date Date de l'absence au format YYYY-MM-DD
 */
export function messageAbsence(nom: string, prenom: string, date: string): string {
  const [annee, mois, jour] = date.split('-');

  return `السلام عليكم ورحمة الله وبركاته

Nous vous informons que ${nom} ${prenom} a été marqué(e) ABSENT(E) le ${jour}/${mois}/${annee}.
Si cette absence est justifiée, merci de nous fournir une justification via votre espace parent ou en nous contactant.

Cordialement, Mosquée Omar`;
}
