-- =====================================================
-- Migration: Ajouter sourate_debut et sourate_fin pour récitations multi-sourates
-- Date: 2025-12-29
-- Description: Modifier table recitations_coran pour supporter des plages de sourates
-- =====================================================

-- 1. Renommer les colonnes existantes
ALTER TABLE recitations_coran
  RENAME COLUMN sourate_numero TO sourate_debut_numero;

ALTER TABLE recitations_coran
  RENAME COLUMN sourate_nom TO sourate_debut_nom;

-- 2. Ajouter les nouvelles colonnes pour sourate de fin
ALTER TABLE recitations_coran
  ADD COLUMN sourate_fin_numero INTEGER NOT NULL DEFAULT 1 CHECK (sourate_fin_numero BETWEEN 1 AND 114);

ALTER TABLE recitations_coran
  ADD COLUMN sourate_fin_nom VARCHAR(100) NOT NULL DEFAULT '';

-- 3. Initialiser sourate_fin avec sourate_debut (pour les données existantes)
UPDATE recitations_coran
SET
  sourate_fin_numero = sourate_debut_numero,
  sourate_fin_nom = sourate_debut_nom
WHERE sourate_fin_numero = 1 AND sourate_fin_nom = '';

-- 4. Retirer les valeurs par défaut (plus nécessaire après l'initialisation)
ALTER TABLE recitations_coran
  ALTER COLUMN sourate_fin_numero DROP DEFAULT;

ALTER TABLE recitations_coran
  ALTER COLUMN sourate_fin_nom DROP DEFAULT;

-- 5. Ajouter contrainte pour valider la plage de sourates
ALTER TABLE recitations_coran
  ADD CONSTRAINT recitations_sourate_plage_valide CHECK (
    sourate_fin_numero >= sourate_debut_numero
  );

-- 6. Ajouter contrainte pour valider les versets dans une même sourate
ALTER TABLE recitations_coran
  ADD CONSTRAINT recitations_versets_meme_sourate_valides CHECK (
    -- Si même sourate, alors verset_fin >= verset_debut
    (sourate_debut_numero = sourate_fin_numero AND verset_fin >= verset_debut)
    OR
    -- Si sourates différentes, pas de contrainte sur versets (car plage multi-sourates)
    (sourate_debut_numero < sourate_fin_numero)
  );

-- 7. Supprimer l'ancienne contrainte devenue obsolète
ALTER TABLE recitations_coran
  DROP CONSTRAINT IF EXISTS recitations_versets_valides;

-- 8. Mettre à jour les index existants
DROP INDEX IF EXISTS idx_recitations_sourate;

CREATE INDEX idx_recitations_sourate_debut ON recitations_coran(eleve_id, sourate_debut_numero, sourate_fin_numero DESC);
CREATE INDEX idx_recitations_sourate_fin ON recitations_coran(eleve_id, sourate_fin_numero, verset_fin DESC);

-- 9. Mettre à jour la fonction get_derniere_progression_eleve
DROP FUNCTION IF EXISTS get_derniere_progression_eleve(UUID);

CREATE OR REPLACE FUNCTION get_derniere_progression_eleve(p_eleve_id UUID)
RETURNS TABLE (
  sourate_debut_numero INTEGER,
  sourate_debut_nom VARCHAR,
  sourate_fin_numero INTEGER,
  sourate_fin_nom VARCHAR,
  dernier_verset_fin INTEGER
) AS $$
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
  ORDER BY r.date_recitation DESC, r.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 10. Mettre à jour les commentaires
COMMENT ON COLUMN recitations_coran.sourate_debut_numero IS 'Numéro de la sourate de début (1-114)';
COMMENT ON COLUMN recitations_coran.sourate_debut_nom IS 'Nom de la sourate de début (ex: "Al-Fatiha")';
COMMENT ON COLUMN recitations_coran.sourate_fin_numero IS 'Numéro de la sourate de fin (1-114). Égal à sourate_debut_numero si une seule sourate';
COMMENT ON COLUMN recitations_coran.sourate_fin_nom IS 'Nom de la sourate de fin';
COMMENT ON COLUMN recitations_coran.verset_debut IS 'Verset de début dans la sourate de début';
COMMENT ON COLUMN recitations_coran.verset_fin IS 'Verset de fin dans la sourate de fin';

COMMENT ON FUNCTION get_derniere_progression_eleve IS 'Retourne la dernière progression validée d''un élève (sourate début + fin) pour suggérer la suite';
