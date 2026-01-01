-- =====================================================
-- Migration: Permettre points négatifs pour ajustements admin
-- Date: 2026-01-01
-- Description:
-- - Modifier la contrainte CHECK sur deductions_points.points_deduits
-- - Permettre valeurs négatives pour représenter ajouts de points
-- - Les ajouts admin utilisent points_deduits négatifs (ex: -10 = ajouter 10 points)
-- =====================================================

-- 1. Supprimer l'ancienne contrainte CHECK
ALTER TABLE deductions_points
  DROP CONSTRAINT IF EXISTS deductions_points_points_deduits_check;

-- 2. Ajouter nouvelle contrainte qui permet valeurs négatives
ALTER TABLE deductions_points
  ADD CONSTRAINT deductions_points_points_deduits_check
  CHECK (points_deduits <> 0 AND points_deduits >= -100 AND points_deduits <= 100);

-- 3. Mettre à jour le commentaire
COMMENT ON COLUMN deductions_points.points_deduits IS
  'Points déduits (positif) ou ajoutés (négatif). Ex: 5 = retirer 5 points, -10 = ajouter 10 points. Utilisé par admin pour ajustements manuels.';

-- 4. Commentaire sur la table
COMMENT ON TABLE deductions_points IS
  'Historique des déductions/ajouts de points comportement. Points négatifs = ajouts admin.';
