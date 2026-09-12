-- Identite propre au compte parent
-- Le nom d'un parent vivait dans eleves.nom_tuteur : deux comptes parents partageant
-- un enfant s'ecrasaient mutuellement des qu'ils modifiaient leur profil.
-- L'identite appartient desormais au compte ; eleves.nom_tuteur reste le tuteur declare de l'eleve.

ALTER TABLE public.professeur_accounts
    ADD COLUMN IF NOT EXISTS nom character varying(100),
    ADD COLUMN IF NOT EXISTS prenom character varying(100),
    ADD COLUMN IF NOT EXISTS telephone character varying(30);

-- Backfill : uniquement les comptes parents seuls parents actifs d'au moins un eleve.
-- Pour un enfant partage, impossible de savoir lequel des comptes porte le nom du tuteur :
-- ces comptes restent vides et leur titulaire renseignera son profil.
UPDATE public.professeur_accounts pa
SET nom = src.nom_tuteur,
    prenom = src.prenom_tuteur,
    telephone = src.telephone_tuteur,
    updated_at = NOW()
FROM (
    SELECT DISTINCT ON (pe.parent_account_id)
           pe.parent_account_id,
           e.nom_tuteur,
           e.prenom_tuteur,
           e.telephone_tuteur
    FROM parent_eleves pe
    JOIN eleves e ON e.id = pe.eleve_id
    WHERE pe.actif = true
      AND (
        SELECT COUNT(*) FROM parent_eleves pe2
        WHERE pe2.eleve_id = pe.eleve_id AND pe2.actif = true
      ) = 1
      AND COALESCE(e.nom_tuteur, '') <> ''
    ORDER BY pe.parent_account_id, pe.created_at
) src
WHERE pa.id = src.parent_account_id
  AND pa.nom IS NULL;
