'use server';

import { query, queryOne } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';
import type { ActionResult } from '@/lib/actions/recitations';

export type TypeActivite =
  | 'recitation'
  | 'revision'
  | 'poeme'
  | 'evaluation'
  | 'comportement'
  | 'punition'
  | 'justification'
  | 'absence_prevue';

export type ActiviteEleve = {
  id: string;
  type: TypeActivite;
  date: string;
  titre: string;
  detail: string | null;
  // Appréciation ou résultat brut (code), la note sur 20 à part
  resultat: string | null;
  note_sur_20: number | null;
};

const LIMITE = 300;

/**
 * Tout ce que fait l'élève, du plus récent au plus ancien.
 * Admin : élèves de son organisation. Professeur : élèves de ses classes uniquement.
 */
export async function getHistoriqueActiviteEleve(eleveId: string): Promise<ActionResult<ActiviteEleve[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    const role = await getCurrentUserRole();
    if (role === 'admin') {
      const eleve = await queryOne<{ organisation_id: string | null }>(
        'SELECT organisation_id FROM eleves WHERE id = $1',
        [eleveId]
      );
      if (!eleve || eleve.organisation_id !== (await requireOrganisationId())) {
        return { success: false, error: 'Accès refusé' };
      }
    } else if (role === 'professeur') {
      const eleve = await queryOne<{ id: string }>(
        `SELECT e.id FROM eleves e
         JOIN affectations_profs_classes a ON a.classe_id = e.classe_id AND a.actif = true
         WHERE e.id = $1 AND a.professeur_id = $2`,
        [eleveId, account.professeur_id]
      );
      if (!eleve) return { success: false, error: 'Accès refusé' };
    } else {
      return { success: false, error: 'Accès refusé' };
    }

    const activites = await query<ActiviteEleve>(
      `SELECT * FROM (
         SELECT r.id::text, CASE WHEN r.type_seance = 'revision' THEN 'revision' ELSE 'recitation' END AS type,
                to_char(r.date_recitation, 'YYYY-MM-DD') AS date,
                CASE WHEN r.sourate_debut_numero = r.sourate_fin_numero
                     THEN r.sourate_debut_nom || ' v.' || r.verset_debut || '-' || r.verset_fin
                     ELSE r.sourate_debut_nom || ' v.' || r.verset_debut || ' → ' || r.sourate_fin_nom || ' v.' || r.verset_fin
                END AS titre,
                r.remarque AS detail, r.note AS resultat, r.note_sur_20::float AS note_sur_20,
                r.created_at AS tri
         FROM recitations_coran r WHERE r.eleve_id = $1

         UNION ALL
         SELECT rp.id::text, 'poeme', to_char(rp.date_recitation, 'YYYY-MM-DD'),
                p.titre || ' v.' || rp.vers_debut || CASE WHEN rp.vers_fin <> rp.vers_debut THEN '-' || rp.vers_fin ELSE '' END,
                rp.remarque, rp.resultat, rp.note_sur_20::float, rp.created_at
         FROM recitations_poemes rp JOIN poemes p ON p.id = rp.poeme_id WHERE rp.eleve_id = $1

         UNION ALL
         SELECT ea.id::text, 'evaluation', to_char(ea.date_evaluation, 'YYYY-MM-DD'),
                'Évaluation', ea.commentaire, ea.appreciation, NULL::float, ea.created_at
         FROM evaluations_arabe ea WHERE ea.eleve_id = $1

         UNION ALL
         SELECT d.id::text, 'comportement', to_char(d.date_deduction, 'YYYY-MM-DD'),
                d.motif || ' (-' || d.points_deduits || ' pts)', d.remarque, NULL, NULL::float, d.created_at
         FROM deductions_points d WHERE d.eleve_id = $1

         UNION ALL
         SELECT pu.id::text, 'punition', to_char(pu.date_punition, 'YYYY-MM-DD'),
                'Punition ' || pu.type_punition, pu.description, pu.statut, NULL::float, pu.created_at
         FROM punitions pu WHERE pu.eleve_id = $1

         UNION ALL
         SELECT j.id::text, 'justification', to_char(pr.date, 'YYYY-MM-DD'),
                'Justificatif d''absence', j.motif, j.statut, NULL::float, j.created_at
         FROM justifications j JOIN presences pr ON pr.id = j.presence_id WHERE j.eleve_id = $1

         UNION ALL
         SELECT ap.id::text, 'absence_prevue', to_char(ap.date, 'YYYY-MM-DD'),
                'Absence annoncée', ap.motif, ap.statut, NULL::float, ap.created_at
         FROM absences_prevues ap WHERE ap.eleve_id = $1
       ) t
       ORDER BY t.date DESC, t.tri DESC
       LIMIT ${LIMITE}`,
      [eleveId]
    );

    return { success: true, data: activites.map(({ tri: _tri, ...a }: ActiviteEleve & { tri?: unknown }) => a) };
  } catch (error) {
    logger.error('Erreur historique activité élève:', error);
    return { success: false, error: "Impossible de charger l'historique" };
  }
}
