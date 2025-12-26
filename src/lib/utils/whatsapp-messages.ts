/**
 * Templates de messages WhatsApp selon les différents contextes
 */

export type MessageContext =
  | 'absence'
  | 'retard'
  | 'justification_validee'
  | 'justification_refusee'
  | 'absence_repetee'
  | 'inscription_validee'
  | 'rappel_general';

interface MessageData {
  eleveNom: string;
  parentNom?: string;
  date?: string;
  motif?: string;
  noteValideur?: string;
  raisonRefus?: string;
  classeNom?: string;
  formule?: string;
  nombreAbsences?: number;
}

/**
 * Génère un message WhatsApp personnalisé selon le contexte
 */
export function generateContextualMessage(
  context: MessageContext,
  data: MessageData
): string {
  const parentName = data.parentNom || 'Madame, Monsieur';
  const ecoleName = 'Mosquée Omar';

  switch (context) {
    case 'absence':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

Nous vous informons que ${data.eleveNom} a été marqué(e) ABSENT(E) le ${data.date || 'aujourd\'hui'}.

Si cette absence est justifiée, merci de nous fournir une justification via votre espace parent ou en nous contactant.

Cordialement,
${ecoleName}`;

    case 'retard':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

Nous vous informons que ${data.eleveNom} est arrivé(e) EN RETARD le ${data.date || 'aujourd\'hui'}.

Nous vous remercions de veiller à la ponctualité de votre enfant.

Cordialement,
${ecoleName}`;

    case 'justification_validee':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

✅ Votre justification d'absence pour ${data.eleveNom} du ${data.date} a été VALIDÉE.

${data.noteValideur ? `Note : ${data.noteValideur}\n\n` : ''}Merci pour votre collaboration.

Cordialement,
${ecoleName}`;

    case 'justification_refusee':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

❌ Votre justification d'absence pour ${data.eleveNom} du ${data.date} a été REFUSÉE.

Raison : ${data.raisonRefus || 'Non spécifiée'}

Pour plus d'informations, n'hésitez pas à nous contacter.

Cordialement,
${ecoleName}`;

    case 'absence_repetee':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

⚠️ Nous constatons que ${data.eleveNom} a accumulé ${data.nombreAbsences || 'plusieurs'} absence(s) récemment.

Nous aimerions échanger avec vous pour comprendre la situation et trouver des solutions ensemble.

Merci de nous contacter dans les plus brefs délais.

Cordialement,
${ecoleName}`;

    case 'inscription_validee':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

✅ L'inscription de ${data.eleveNom} a été VALIDÉE avec succès !

📚 Classe assignée : ${data.classeNom || 'À définir'}
📋 Formule : ${data.formule || 'À définir'}

Vous serez contacté(e) prochainement pour les détails pratiques.

Bienvenue à ${ecoleName} !

Cordialement,
L'équipe pédagogique`;

    case 'rappel_general':
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

Nous vous contactons concernant ${data.eleveNom}.

${data.motif || 'Merci de nous contacter pour plus d\'informations.'}

Cordialement,
${ecoleName}`;

    default:
      return `السلام عليكم ورحمة الله وبركاته ${parentName},

Nous vous contactons concernant ${data.eleveNom}.

Cordialement,
${ecoleName}`;
  }
}

/**
 * Helpers spécifiques pour chaque contexte
 */

export function generateAbsenceMessage(eleveNom: string, parentNom?: string, date?: string) {
  return generateContextualMessage('absence', { eleveNom, parentNom, date });
}

export function generateRetardMessage(eleveNom: string, parentNom?: string, date?: string) {
  return generateContextualMessage('retard', { eleveNom, parentNom, date });
}

export function generateJustificationValideeMessage(
  eleveNom: string,
  parentNom: string,
  date: string,
  noteValideur?: string
) {
  return generateContextualMessage('justification_validee', {
    eleveNom,
    parentNom,
    date,
    noteValideur,
  });
}

export function generateJustificationRefuseeMessage(
  eleveNom: string,
  parentNom: string,
  date: string,
  raisonRefus: string
) {
  return generateContextualMessage('justification_refusee', {
    eleveNom,
    parentNom,
    date,
    raisonRefus,
  });
}

export function generateAbsenceRepeteeMessage(
  eleveNom: string,
  parentNom: string,
  nombreAbsences: number
) {
  return generateContextualMessage('absence_repetee', {
    eleveNom,
    parentNom,
    nombreAbsences,
  });
}

export function generateInscriptionValideeMessage(
  eleveNom: string,
  parentNom: string,
  classeNom: string,
  formule: string
) {
  return generateContextualMessage('inscription_validee', {
    eleveNom,
    parentNom,
    classeNom,
    formule,
  });
}
