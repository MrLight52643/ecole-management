-- Migration: Supprimer punitions automatiques et ajouter champ punition optionnel
-- Date: 2026-01-05
-- Description:
--   1. Ajouter champ "punition" optionnel dans deductions_points
--   2. Supprimer le trigger et la fonction de génération automatique de punitions
--   3. La table punitions reste pour l'historique mais ne sera plus alimentée automatiquement

-- 1. Ajouter colonne punition dans deductions_points
ALTER TABLE deductions_points
ADD COLUMN IF NOT EXISTS punition TEXT;

COMMENT ON COLUMN deductions_points.punition IS 'Punition optionnelle définie par le professeur/admin lors de la déduction';

-- 2. Supprimer le trigger de génération automatique
DROP TRIGGER IF EXISTS auto_create_punitions ON deductions_points;

-- 3. Supprimer la fonction de génération automatique
DROP FUNCTION IF EXISTS auto_create_punitions_function() CASCADE;

-- 4. Conserver la table punitions pour l'historique (RLS déjà en place)
-- Note: Les anciennes punitions restent accessibles en lecture seule
-- La table peut être supprimée plus tard si nécessaire

COMMENT ON TABLE punitions IS 'Table historique - Punitions manuelles uniquement (générées via deductions_points.punition)';
