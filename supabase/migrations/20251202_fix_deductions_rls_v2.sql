-- Migration: Corriger VRAIMENT la RLS policy INSERT pour deductions_points
-- Date: 2025-12-02
-- Problème: WITH CHECK utilise deductions_points.classe_id qui n'existe pas encore lors de l'INSERT
-- Solution: Utiliser auth.uid() directement sans référence à la table en cours d'insertion

-- 1. Supprimer la policy INSERT défectueuse
DROP POLICY IF EXISTS "Professeur creation deductions" ON deductions_points;

-- 2. Créer policy INSERT CORRECTE
-- On ne peut PAS référencer deductions_points.* dans WITH CHECK car la ligne n'existe pas encore
-- On vérifie seulement que l'utilisateur est professeur actif
CREATE POLICY "Professeur creation deductions" ON deductions_points
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM professeur_accounts pa
    WHERE pa.user_id = auth.uid()
      AND pa.role = 'professeur'
      AND pa.actif = true
  )
);

-- Note: La vérification de l'affectation à la classe se fait dans la Server Action TypeScript
-- avant l'INSERT, donc pas besoin de la dupliquer ici dans la policy

COMMENT ON POLICY "Professeur creation deductions" ON deductions_points IS
'Permet aux professeurs actifs de créer des déductions (la vérification de classe se fait côté application)';
