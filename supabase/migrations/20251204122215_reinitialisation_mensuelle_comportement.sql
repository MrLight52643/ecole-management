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

  -- Mettre à jour le solde dans `solde_points_eleves` et la date de reset dans `eleves`
  UPDATE solde_points_eleves spe
  SET points_actuels = 100
  FROM eleves e
  WHERE spe.eleve_id = e.id
    AND (e.comportement_dernier_reset_mois IS NULL OR e.comportement_dernier_reset_mois != v_mois_actuel);

  -- Mettre à jour uniquement la table eleves pour marquer le reset
  UPDATE eleves
  SET comportement_dernier_reset_mois = v_mois_actuel
  WHERE comportement_dernier_reset_mois IS NULL OR comportement_dernier_reset_mois != v_mois_actuel;

  RAISE NOTICE 'Comportement réinitialisé pour les élèves concernés.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 3. Supprimer l'ancienne fonction trigger et le trigger car ils sont incorrects
DROP TRIGGER IF EXISTS trigger_verifier_reset_comportement ON eleves;
DROP FUNCTION IF EXISTS verifier_reset_comportement();


-- 4. Initialiser le champ pour les élèves existants
UPDATE eleves
SET comportement_dernier_reset_mois = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
WHERE comportement_dernier_reset_mois IS NULL;

-- 5. Commentaires
COMMENT ON COLUMN eleves.comportement_dernier_reset_mois IS 'Mois du dernier reset du comportement (format YYYY-MM)';
COMMENT ON FUNCTION reinitialiser_comportement_mensuel() IS 'Réinitialise le solde de comportement de tous les élèves pour le nouveau mois en utilisant la table solde_points_eleves';
