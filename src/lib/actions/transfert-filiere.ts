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

export type FicheJumelle = {
  id: string;
  orgId: string;
  orgNom: string;
  classeNom: string | null;
};

export async function getFicheJumelle(eleveId: string): Promise<ActionResult<FicheJumelle | null>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const rows = await query<{ id: string; org_id: string; org_nom: string; classe_nom: string | null }>(
      `SELECT j.id, o.id as org_id, o.nom as org_nom, c.nom as classe_nom
       FROM eleves e
       JOIN eleves j ON j.id <> e.id
         AND LOWER(j.nom) = LOWER(e.nom)
         AND LOWER(j.prenom) = LOWER(e.prenom)
         AND j.date_naissance = e.date_naissance
         AND j.organisation_id IS DISTINCT FROM e.organisation_id
         AND COALESCE(j.archived, false) = false
       JOIN organisations o ON o.id = j.organisation_id
       LEFT JOIN classes c ON c.id = j.classe_id
       WHERE e.id = $1
       LIMIT 1`,
      [eleveId]
    );

    const row = rows[0];
    return {
      success: true,
      data: row ? { id: row.id, orgId: row.org_id, orgNom: row.org_nom, classeNom: row.classe_nom } : null,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la recherche de la fiche jumelle',
    };
  }
}

export async function inscrireEleveAutreFiliere(
  eleveId: string,
  organisationId: string,
  classeId: string | null,
  formule: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const source = await query<{ organisation_id: string | null }>(
      'SELECT organisation_id FROM eleves WHERE id = $1',
      [eleveId]
    );
    if (!source[0]) {
      return { success: false, error: 'Élève introuvable' };
    }
    if (source[0].organisation_id === organisationId) {
      return { success: false, error: 'L\'élève est déjà dans cette filière' };
    }

    const existante = await query<{ id: string }>(
      `SELECT j.id FROM eleves e
       JOIN eleves j ON j.id <> e.id
         AND LOWER(j.nom) = LOWER(e.nom)
         AND LOWER(j.prenom) = LOWER(e.prenom)
         AND j.date_naissance = e.date_naissance
         AND j.organisation_id = $2
         AND COALESCE(j.archived, false) = false
       WHERE e.id = $1
       LIMIT 1`,
      [eleveId, organisationId]
    );
    if (existante[0]) {
      return { success: false, error: 'Une fiche existe déjà pour cet élève dans cette filière' };
    }

    const nouvelId = await transaction(async (client) => {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO eleves (
          nom, prenom, date_naissance, lieu_naissance, sexe,
          nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_maman, telephone_tuteur_2,
          email_tuteur, adresse, code_postal, ville, situation_parents,
          nombre_freres_soeurs, handicap, allergies, autorisation_sortie, autorisation_photo,
          besoin_prise_en_charge, whatsapp_pere, whatsapp_maman, photo_url, assurance_url,
          annee_scolaire, formule_inscription, classe_id, organisation_id, actif
        )
        SELECT
          nom, prenom, date_naissance, lieu_naissance, sexe,
          nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_maman, telephone_tuteur_2,
          email_tuteur, adresse, code_postal, ville, situation_parents,
          nombre_freres_soeurs, handicap, allergies, autorisation_sortie, autorisation_photo,
          besoin_prise_en_charge, whatsapp_pere, whatsapp_maman, photo_url, assurance_url,
          annee_scolaire, $2, $3, $4, true
        FROM eleves WHERE id = $1
        RETURNING id`,
        [eleveId, formule, classeId, organisationId]
      );
      const id = inserted.rows[0].id;

      await client.query(
        `INSERT INTO parent_eleves (parent_account_id, eleve_id, relation, contact_principal, actif)
         SELECT parent_account_id, $2, relation, contact_principal, true
         FROM parent_eleves
         WHERE eleve_id = $1 AND actif = true`,
        [eleveId, id]
      );

      return id;
    });

    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true, data: { id: nouvelId } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la double inscription',
    };
  }
}
