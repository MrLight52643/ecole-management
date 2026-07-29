'use server';

import { query, transaction } from '@/lib/db';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { revalidatePath } from 'next/cache';

export type OrgAvecGroupes = {
  orgId: string;
  orgNom: string;
  groupes: {
    id: string;
    nom: string;
  }[];
};

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function getTousGroupesParOrganisation(): Promise<ActionResult<OrgAvecGroupes[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const rows = await query<{ org_id: string; org_nom: string; id: string; nom: string }>(
      `SELECT o.id as org_id, o.nom as org_nom, c.id, c.nom
       FROM classes c
       JOIN organisations o ON o.id = c.organisation_id
       WHERE c.actif = true
       ORDER BY o.nom, c.nom`
    );

    const map = new Map<string, OrgAvecGroupes>();
    for (const row of rows) {
      if (!map.has(row.org_id)) {
        map.set(row.org_id, { orgId: row.org_id, orgNom: row.org_nom, groupes: [] });
      }
      map.get(row.org_id)!.groupes.push({ id: row.id, nom: row.nom });
    }

    return { success: true, data: Array.from(map.values()) };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des groupes',
    };
  }
}

export async function transfererEleveFiliere(
  eleveId: string,
  nouvelOrganisationId: string,
  nouvelleClasseId: string | null,
  nouvelleFormule: string
): Promise<ActionResult> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await transaction(async (client) => {
      await client.query(
        `UPDATE eleves SET organisation_id = $1, classe_id = $2, formule_inscription = $3 WHERE id = $4`,
        [nouvelOrganisationId, nouvelleClasseId, nouvelleFormule, eleveId]
      );
      await client.query(
        `UPDATE inscriptions SET organisation_id = $1 WHERE eleve_id = $2`,
        [nouvelOrganisationId, eleveId]
      );
    });

    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du transfert',
    };
  }
}
