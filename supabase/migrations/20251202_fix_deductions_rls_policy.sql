-- Migration: Corriger la RLS policy pour permettre INSERT sur deductions_points
-- Date: 2025-12-02
-- Problème: La policy "FOR ALL" utilisait USING() mais pas WITH CHECK() pour INSERT
-- Solution: Séparer les policies SELECT et INSERT explicitement

-- 1. Supprimer l'ancienne policy trop restrictive
DROP POLICY IF EXISTS "Professeur gestion deductions" ON deductions_points;

-- 2. Créer policy SELECT (lecture)
CREATE POLICY "Professeur lecture deductions" ON deductions_points
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    JOIN professeurs p ON pa.professeur_id = p.id
    JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
      AND apc.classe_id = deductions_points.classe_id
      AND apc.actif = true
  )
);

-- 3. Créer policy INSERT (création) avec WITH CHECK
CREATE POLICY "Professeur creation deductions" ON deductions_points
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    JOIN professeurs p ON pa.professeur_id = p.id
    JOIN affectations_profs_classes apc ON p.id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
      AND apc.classe_id = deductions_points.classe_id
      AND apc.actif = true
      AND p.id = deductions_points.professeur_id  -- Vérifier que le professeur est bien celui qui insère
  )
);

-- 4. Créer policy UPDATE (modification)
CREATE POLICY "Professeur modification deductions" ON deductions_points
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
      AND pa.professeur_id = deductions_points.professeur_id  -- Seulement ses propres déductions
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
      AND pa.professeur_id = deductions_points.professeur_id
  )
);

-- 5. Créer policy DELETE (suppression)
CREATE POLICY "Professeur suppression deductions" ON deductions_points
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
      AND pa.professeur_id = deductions_points.professeur_id  -- Seulement ses propres déductions
  )
);

COMMENT ON POLICY "Professeur lecture deductions" ON deductions_points IS
'Permet aux professeurs de voir les déductions de leurs classes affectées';

COMMENT ON POLICY "Professeur creation deductions" ON deductions_points IS
'Permet aux professeurs de créer des déductions pour leurs classes affectées';

COMMENT ON POLICY "Professeur modification deductions" ON deductions_points IS
'Permet aux professeurs de modifier uniquement leurs propres déductions';

COMMENT ON POLICY "Professeur suppression deductions" ON deductions_points IS
'Permet aux professeurs de supprimer uniquement leurs propres déductions';
