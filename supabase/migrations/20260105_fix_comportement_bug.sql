-- Correction du bug "record "new" has no field "comportement_solde""
-- Ce script est une correction de la migration 20251204122215_reinitialisation_mensuelle_comportement.sql.
-- Il doit être appliqué APRÈS la migration originale ou lors de la prochaine application des migrations.

-- 1. Suppression du trigger et de la fonction verifier_reset_comportement
--    Cette fonction était la cause de l'erreur car elle tentait d'accéder
--    à NEW.comportement_solde sur la table eleves, une colonne inexistante
--    et une logique incorrecte pour un trigger sur DELETE/UPDATE.
DROP TRIGGER IF EXISTS trigger_verifier_reset_comportement ON eleves;
DROP FUNCTION IF EXISTS verifier_reset_comportement();

-- 2. Recréation/Modification de la fonction reinitialiser_comportement_mensuel
--    Cette fonction est mise à jour pour réinitialiser correctement le solde de points
--    dans la table `solde_points_eleves` (points_actuels = 100)
--    et mettre à jour le champ `comportement_dernier_reset_mois` dans la table `eleves`.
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

-- 3. Mise à jour des commentaires pour refléter les changements
COMMENT ON COLUMN eleves.comportement_dernier_reset_mois IS 'Mois du dernier reset du comportement (format YYYY-MM)';
COMMENT ON FUNCTION reinitialiser_comportement_mensuel() IS 'Réinitialise le solde de comportement de tous les élèves pour le nouveau mois en utilisant la table solde_points_eleves';

-- Initialiser le champ pour les élèves existants (si la colonne est nouvelle ou non initialisée)
UPDATE eleves
SET comportement_dernier_reset_mois = TO_CHAR(CURRENT_DATE, 'YYYY-MM')
WHERE comportement_dernier_reset_mois IS NULL;
