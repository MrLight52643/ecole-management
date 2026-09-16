'use server';

import { query } from '@/lib/db';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { getCurrentUserRole } from '@/lib/auth/actions';

export interface ResultatRecherche {
  id: string;
  nom: string;
  prenom: string;
  detail: string | null;
}

export interface RechercheGlobale {
  eleves: ResultatRecherche[];
  professeurs: ResultatRecherche[];
  parents: ResultatRecherche[];
}

const VIDE: RechercheGlobale = { eleves: [], professeurs: [], parents: [] };

/**
 * Recherche transverse pour la palette de commandes admin.
 * Limitee a 6 resultats par type : la palette n'est pas une page de liste.
 */
export async function rechercheGlobale(terme: string): Promise<RechercheGlobale> {
  const role = await getCurrentUserRole();
  if (role !== 'admin') return VIDE;

  const recherche = terme.trim();
  if (recherche.length < 2) return VIDE;

  const organisationId = await getCurrentUserOrganisationId();
  if (!organisationId) return VIDE;

  const motif = `%${recherche}%`;

  const [eleves, professeurs, parents] = await Promise.all([
    query<ResultatRecherche>(
      `SELECT e.id, e.nom, e.prenom, c.nom as detail
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.organisation_id = $1
         AND e.actif = true
         AND (e.nom ILIKE $2 OR e.prenom ILIKE $2)
       ORDER BY LOWER(e.nom) ASC
       LIMIT 6`,
      [organisationId, motif]
    ),
    query<ResultatRecherche>(
      `SELECT id, nom, prenom, email as detail
       FROM professeurs
       WHERE organisation_id = $1
         AND actif = true
         AND (nom ILIKE $2 OR prenom ILIKE $2 OR email ILIKE $2)
       ORDER BY LOWER(nom) ASC
       LIMIT 6`,
      [organisationId, motif]
    ),
    query<ResultatRecherche>(
      `SELECT * FROM (
         SELECT DISTINCT ON (pa.id) pa.id,
                COALESCE(NULLIF(pa.nom, ''), e.nom_tuteur, '') as nom,
                COALESCE(NULLIF(pa.prenom, ''), e.prenom_tuteur, '') as prenom,
                u.email as detail
         FROM professeur_accounts pa
         LEFT JOIN users u ON u.id = pa.user_id
         JOIN parent_eleves pe ON pe.parent_account_id = pa.id AND pe.actif = true
         JOIN eleves e ON e.id = pe.eleve_id AND e.organisation_id = $1
         WHERE (pa.nom ILIKE $2 OR pa.prenom ILIKE $2 OR u.email ILIKE $2
                OR e.nom_tuteur ILIKE $2 OR e.prenom_tuteur ILIKE $2)
         ORDER BY pa.id
       ) p
       ORDER BY LOWER(nom) ASC
       LIMIT 6`,
      [organisationId, motif]
    ),
  ]);

  return { eleves, professeurs, parents };
}
