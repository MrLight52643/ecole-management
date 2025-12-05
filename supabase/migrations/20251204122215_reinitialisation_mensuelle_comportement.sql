-- Migration: Réinitialisation mensuelle automatique des points de comportement
-- Date: 2024-12-04
-- Description: Ajoute un système de réinitialisation mensuelle du solde de points de comportement

-- 1. Ajouter une colonne pour tracker le dernier mois de réinitialisation
ALTER TABLE eleves
ADD COLUMN IF NOT EXISTS comportement_dernier_reset_mois TEXT DEFAULT TO_CHAR(CURRENT_DATE, 'YYYY-MM');

-- 2. Créer une fonction pour réinitialiser automatiquement les points mensuellement
CREATE OR REPLACE FUNCTION reinitialiser_comportement_mensuel()
RETURNS void AS $$
DECLARE
  v_mois_actuel TEXT;
BEGIN
  -- Obtenir le mois actuel au format YYYY-MM
  v_mois_actuel := TO_CHAR(CURRENT_DATE, 'YYYY-MM');

  -- Réinitialiser le solde de comportement pour les élèves dont le dernier reset n'est pas ce mois
  UPDATE eleves
  SET
    comportement_solde = 0,
    comportement_dernier_reset_mois = v_mois_actuel
  WHERE comportement_dernier_reset_mois IS NULL
     OR comportement_dernier_reset_mois != v_mois_actuel;

  RAISE NOTICE 'Comportement réinitialisé pour % élèves', (SELECT count(*) FROM eleves WHERE comportement_dernier_reset_mois = v_mois_actuel);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Créer une fonction trigger pour vérifier automatiquement lors de la lecture
CREATE OR REPLACE FUNCTION verifier_reset_comportement()
RETURNS TRIGGER AS $$
DECLARE
  v_mois_actuel TEXT;
BEGIN
  v_mois_actuel := TO_CHAR(CURRENT_DATE, 'YYYY-MM');

  -- Si le dernier reset n'est pas ce mois, réinitialiser
  IF NEW.comportement_dernier_reset_mois IS NULL OR NEW.comportement_dernier_reset_mois != v_mois_actuel THEN
    NEW.comportement_solde := 0;
    NEW.comportement_dernier_reset_mois := v_mois_actuel;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Créer un trigger BEFORE UPDATE sur la table eleves
DROP TRIGGER IF EXISTS trigger_verifier_reset_comportement ON eleves;
CREATE TRIGGER trigger_verifier_reset_comportement
  BEFORE UPDATE ON eleves
  FOR EACH ROW
  EXECUTE FUNCTION verifier_reset_comportement();

-- 5. Initialiser le champ pour les élèves existants
UPDATE eleves
SET comportement_dernier_reset_mois = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
WHERE comportement_dernier_reset_mois IS NULL;

-- 6. Commentaires
COMMENT ON COLUMN eleves.comportement_dernier_reset_mois IS 'Mois du dernier reset du comportement (format YYYY-MM)';
COMMENT ON FUNCTION reinitialiser_comportement_mensuel() IS 'Réinitialise le solde de comportement de tous les élèves pour le nouveau mois';
COMMENT ON FUNCTION verifier_reset_comportement() IS 'Vérifie et réinitialise automatiquement le comportement si on change de mois';
