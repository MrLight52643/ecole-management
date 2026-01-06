/**
 * Génère une URL d'avatar automatique via ui-avatars.com
 * Utilisé uniquement pour les adultes (photo optionnelle)
 * Les enfants doivent uploader une vraie photo
 * 
 * @param prenom - Prénom de la personne
 * @param nom - Nom de la personne
 * @param options - Options de personnalisation
 * @returns URL de l'avatar généré
 */
export function generateAvatarUrl(
    prenom: string,
    nom: string,
    options?: {
        size?: number;
        background?: string;
        color?: string;
    }
): string {
    const { size = 200, background = '10b981', color = 'fff' } = options || {};

    const name = `${prenom} ${nom}`.trim();
    const encodedName = encodeURIComponent(name);

    return `https://ui-avatars.com/api/?name=${encodedName}&size=${size}&background=${background}&color=${color}`;
}

/**
 * Couleurs prédéfinies pour les avatars
 */
export const AVATAR_COLORS = {
    /** Vert - utilisé pour les adultes */
    ADULT: '10b981',
    /** Bleu - couleur alternative */
    BLUE: '3b82f6',
    /** Violet - couleur alternative */
    PURPLE: '8b5cf6',
} as const;
