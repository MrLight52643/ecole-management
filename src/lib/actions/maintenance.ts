'use server';

import { revalidatePath } from 'next/cache';
import { query, execute } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth/actions';
import { logger } from '@/lib/utils/logger';

const EMAIL_MAINTENANCE = 'oka26990@gmail.com';

export type ReglagesMaintenance = {
  active: boolean;
  debut: string | null;
  fin: string | null;
  message: string | null;
};

export type EtatMaintenance = ReglagesMaintenance & {
  enCours: boolean;
  estResponsable: boolean;
};

function estResponsable(email: string | null | undefined): boolean {
  return email?.toLowerCase() === EMAIL_MAINTENANCE;
}

async function lireReglages(): Promise<ReglagesMaintenance> {
  const rows = await query<{ cle: string; valeur: string }>(
    `SELECT cle, valeur FROM parametres_systeme
     WHERE cle IN ('maintenance_active', 'maintenance_debut', 'maintenance_fin', 'maintenance_message')`
  );
  const valeur = (cle: string) => rows.find((r) => r.cle === cle)?.valeur || null;
  return {
    active: valeur('maintenance_active') === 'true',
    debut: valeur('maintenance_debut'),
    fin: valeur('maintenance_fin'),
    message: valeur('maintenance_message'),
  };
}

/**
 * Etat de la maintenance pour l'utilisateur courant.
 * En cours si le mode immediat est actif, ou si on est dans la plage programmee.
 */
export async function getEtatMaintenance(): Promise<EtatMaintenance> {
  const user = await getCurrentUser();
  const reglages = await lireReglages();
  const maintenant = Date.now();
  const debut = reglages.debut ? new Date(reglages.debut).getTime() : null;
  const fin = reglages.fin ? new Date(reglages.fin).getTime() : null;

  const programmeeEnCours = debut !== null && maintenant >= debut && (fin === null || maintenant < fin);
  // Le mode immediat s'arrete aussi a l'heure de fin si elle est renseignee
  const immediatEnCours = reglages.active && (fin === null || maintenant < fin);

  return {
    ...reglages,
    enCours: immediatEnCours || programmeeEnCours,
    estResponsable: estResponsable(user?.email),
  };
}

export async function setMaintenance(
  reglages: ReglagesMaintenance
): Promise<{ success: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!estResponsable(user?.email)) {
    return { success: false, error: 'Non autorisé' };
  }

  const debut = reglages.debut ? new Date(reglages.debut) : null;
  const fin = reglages.fin ? new Date(reglages.fin) : null;
  if ((debut && isNaN(debut.getTime())) || (fin && isNaN(fin.getTime()))) {
    return { success: false, error: 'Date invalide' };
  }
  if (debut && fin && fin <= debut) {
    return { success: false, error: 'La fin doit être après le début' };
  }

  const valeurs: [string, string][] = [
    ['maintenance_active', reglages.active ? 'true' : 'false'],
    ['maintenance_debut', debut ? debut.toISOString() : ''],
    ['maintenance_fin', fin ? fin.toISOString() : ''],
    ['maintenance_message', reglages.message?.trim() ?? ''],
  ];

  try {
    for (const [cle, valeur] of valeurs) {
      await execute(
        `INSERT INTO parametres_systeme (cle, valeur, description, type_donnee, modifiable_par_admin)
         VALUES ($1, $2, 'Mode maintenance', 'text', false)
         ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur, updated_at = now()`,
        [cle, valeur]
      );
    }
    logger.warn(`[MAINTENANCE] Reglages modifies par ${user?.email}: ${JSON.stringify(valeurs)}`);
    revalidatePath('/', 'layout');
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}
