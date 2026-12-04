-- Revision : meme systeme que la recitation (seance, notes, devoirs), mais elle porte
-- sur ce qui est deja appris et ne fait donc jamais avancer la progression de l'eleve.
-- Les lignes existantes restent des recitations.

ALTER TABLE public.recitations_coran
    ADD COLUMN IF NOT EXISTS type_seance varchar(20) NOT NULL DEFAULT 'recitation'
    CHECK (type_seance IN ('recitation', 'revision'));

ALTER TABLE public.recitations_devoirs
    ADD COLUMN IF NOT EXISTS type_seance varchar(20) NOT NULL DEFAULT 'recitation'
    CHECK (type_seance IN ('recitation', 'revision'));

CREATE INDEX IF NOT EXISTS idx_recitations_coran_eleve_type_date
    ON public.recitations_coran(eleve_id, type_seance, date_recitation);

CREATE OR REPLACE FUNCTION public.get_derniere_progression_eleve(p_eleve_id uuid) RETURNS TABLE(sourate_debut_numero integer, sourate_debut_nom character varying, sourate_fin_numero integer, sourate_fin_nom character varying, dernier_verset_fin integer)
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.sourate_debut_numero,
    r.sourate_debut_nom,
    r.sourate_fin_numero,
    r.sourate_fin_nom,
    r.verset_fin as dernier_verset_fin
  FROM recitations_coran r
  WHERE r.eleve_id = p_eleve_id
    AND r.note != 'a_refaire' -- Exclure les récitations à refaire
    AND r.type_seance = 'recitation' -- Une revision ne fait pas avancer la progression
  ORDER BY r.date_recitation DESC, r.created_at DESC
  LIMIT 1;
END;
$$;
