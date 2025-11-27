/**
 * Génère un lien WhatsApp avec message pré-rempli
 */
export function generateWhatsAppLink(
  phoneNumber: string,
  message: string
): string {
  // Nettoyer le numéro (retirer espaces et caractères spéciaux sauf +)
  const cleanPhone = phoneNumber.replace(/[^\d+]/g, '');

  // Encoder le message pour l'URL
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}
